import { randomUUID } from "node:crypto";

export type JobStatus = "queued" | "running" | "succeeded" | "failed";

export interface JobEvent {
  id: number;
  at: string;
  message: string;
  current?: number;
  total?: number;
}

export interface JobSnapshot {
  id: string;
  type: string;
  status: JobStatus;
  message: string;
  current: number;
  total: number;
  succeeded: number;
  failed: number;
  createdAt: string;
  updatedAt: string;
  finishedAt: string | null;
  result: unknown;
  error: string | null;
  events: JobEvent[];
}

interface JobMutable {
  id: string;
  type: string;
  status: JobStatus;
  message: string;
  current: number;
  total: number;
  succeeded: number;
  failed: number;
  createdAt: string;
  updatedAt: string;
  finishedAt: string | null;
  result: unknown;
  error: string | null;
  events: JobEvent[];
}

export class JobStore {
  private readonly jobs = new Map<string, JobMutable>();
  private nextEventId = 1;

  start(type: string, run: (job: JobController) => Promise<unknown>): JobSnapshot {
    const now = new Date().toISOString();
    const job: JobMutable = {
      id: randomUUID(),
      type,
      status: "queued",
      message: "Queued",
      current: 0,
      total: 0,
      succeeded: 0,
      failed: 0,
      createdAt: now,
      updatedAt: now,
      finishedAt: null,
      result: null,
      error: null,
      events: []
    };

    this.jobs.set(job.id, job);
    this.trimOldJobs();

    void this.runJob(job, run);
    return this.snapshot(job);
  }

  get(id: string): JobSnapshot | undefined {
    const job = this.jobs.get(id);
    return job ? this.snapshot(job) : undefined;
  }

  private async runJob(job: JobMutable, run: (controller: JobController) => Promise<unknown>): Promise<void> {
    this.update(job, { status: "running", message: "Running" });

    try {
      const controller = new JobController((event) => {
        this.addEvent(job, event.message, event.current, event.total);
        this.update(job, {
          message: event.message,
          current: event.current ?? job.current,
          total: event.total ?? job.total
        });
      });
      const result = await run(controller);
      const counts = extractCounts(result);
      this.update(job, {
        status: "succeeded",
        message: "Done",
        result,
        succeeded: counts.succeeded,
        failed: counts.failed,
        current: counts.total || job.total || job.current,
        total: counts.total || job.total || job.current,
        finishedAt: new Date().toISOString()
      });
      this.addEvent(job, "Done", job.current, job.total);
    } catch (error) {
      this.update(job, {
        status: "failed",
        message: error instanceof Error ? error.message : "Job failed",
        error: error instanceof Error ? error.message : String(error),
        finishedAt: new Date().toISOString()
      });
      this.addEvent(job, job.message, job.current, job.total);
    }
  }

  private update(job: JobMutable, patch: Partial<JobMutable>): void {
    Object.assign(job, patch, { updatedAt: new Date().toISOString() });
  }

  private addEvent(job: JobMutable, message: string, current?: number, total?: number): void {
    job.events.push({
      id: this.nextEventId,
      at: new Date().toISOString(),
      message,
      current,
      total
    });
    this.nextEventId += 1;
    if (job.events.length > 80) {
      job.events.splice(0, job.events.length - 80);
    }
  }

  private snapshot(job: JobMutable): JobSnapshot {
    return {
      ...job,
      events: [...job.events]
    };
  }

  private trimOldJobs(): void {
    if (this.jobs.size <= 50) {
      return;
    }

    const finished = [...this.jobs.values()]
      .filter((job) => job.status === "succeeded" || job.status === "failed")
      .sort((a, b) => a.updatedAt.localeCompare(b.updatedAt));

    for (const job of finished.slice(0, this.jobs.size - 50)) {
      this.jobs.delete(job.id);
    }
  }
}

export class JobController {
  constructor(private readonly emit: (event: { message: string; current?: number; total?: number }) => void) {}

  progress(message: string, current?: number, total?: number): void {
    this.emit({ message, current, total });
  }
}

function extractCounts(result: unknown): { total: number; succeeded: number; failed: number } {
  if (!result || typeof result !== "object") {
    return { total: 0, succeeded: 0, failed: 0 };
  }

  const record = result as Record<string, unknown>;
  const attempted = numberValue(record.attempted);
  const scannedMessages = numberValue(record.scannedMessages);
  const createdLinks = numberValue(record.createdLinks);
  const duplicateLinks = numberValue(record.duplicateLinks);
  const succeeded = numberValue(record.succeeded);
  const failed = numberValue(record.failed);

  return {
    total: attempted || scannedMessages,
    succeeded: succeeded || createdLinks,
    failed: failed || duplicateLinks
  };
}

function numberValue(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}
