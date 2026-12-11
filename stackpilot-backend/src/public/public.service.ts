import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Resume } from '../resumes/entities/resume.entity';
import { Job } from '../jobs/entities/job.entity';
import { User } from '../users/user.entity';
import { SYSTEM_LIMITS } from '../common/constants';

export interface PublicStatsResponse {
  resumesAnalyzed: number;
  jobsIndexed: number;
  companiesIndexed: number;
  registeredDevelopers: number;
  limits: {
    dailyResumeScans: number;
    freeTierSavedJobs: number;
  };
}

const CACHE_TTL_MS = 10 * 60 * 1000;

@Injectable()
export class PublicService {
  private cachedStats: {
    value: PublicStatsResponse;
    expiresAt: number;
  } | null = null;
  private inFlightRequest: Promise<PublicStatsResponse> | null = null;

  constructor(
    @InjectRepository(Resume)
    private readonly resumeRepository: Repository<Resume>,
    @InjectRepository(Job)
    private readonly jobRepository: Repository<Job>,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
  ) {}

  async getStats(): Promise<PublicStatsResponse> {
    const now = Date.now();
    if (this.cachedStats && now < this.cachedStats.expiresAt) {
      return this.cachedStats.value;
    }

    if (this.inFlightRequest) {
      return this.inFlightRequest;
    }

    this.inFlightRequest = this.computeStats()
      .then((value) => {
        this.cachedStats = {
          value,
          expiresAt: Date.now() + CACHE_TTL_MS,
        };
        return value;
      })
      .finally(() => {
        this.inFlightRequest = null;
      });

    return this.inFlightRequest;
  }

  private async computeStats(): Promise<PublicStatsResponse> {
    const [resumesAnalyzed, jobsIndexed, companiesRaw, registeredDevelopers] =
      await Promise.all([
        this.resumeRepository.count(),
        this.jobRepository.count(),
        this.jobRepository
          .createQueryBuilder('job')
          .select('COUNT(DISTINCT job.company)', 'count')
          .where("job.company IS NOT NULL AND job.company <> ''")
          .getRawOne<{ count: string }>(),
        this.userRepository.count(),
      ]);

    const companiesIndexed = Number(companiesRaw?.count ?? 0) || 0;

    return {
      resumesAnalyzed,
      jobsIndexed,
      companiesIndexed,
      registeredDevelopers,
      limits: {
        dailyResumeScans: SYSTEM_LIMITS.DAILY_RESUME_SCANS,
        freeTierSavedJobs: SYSTEM_LIMITS.FREE_TIER_SAVED_JOBS,
      },
    };
  }
}
