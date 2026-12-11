import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { PublicService } from './public.service';
import { Resume } from '../resumes/entities/resume.entity';
import { Job } from '../jobs/entities/job.entity';
import { User } from '../users/user.entity';
import { SYSTEM_LIMITS } from '../common/constants';

describe('PublicService', () => {
  let service: PublicService;

  const mockResumeRepo = {
    count: jest.fn(),
  };

  const mockGetRawOne = jest.fn();
  const mockQueryBuilder = {
    select: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    getRawOne: mockGetRawOne,
  };

  const mockJobRepo = {
    count: jest.fn(),
    createQueryBuilder: jest.fn(() => mockQueryBuilder),
  };

  const mockUserRepo = {
    count: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    mockResumeRepo.count.mockResolvedValue(42);
    mockJobRepo.count.mockResolvedValue(180);
    mockGetRawOne.mockResolvedValue({ count: '35' });
    mockUserRepo.count.mockResolvedValue(15);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PublicService,
        { provide: getRepositoryToken(Resume), useValue: mockResumeRepo },
        { provide: getRepositoryToken(Job), useValue: mockJobRepo },
        { provide: getRepositoryToken(User), useValue: mockUserRepo },
      ],
    }).compile();

    service = module.get<PublicService>(PublicService);
  });

  it('returns aggregate counts and SYSTEM_LIMITS without PII', async () => {
    const result = await service.getStats();

    expect(result).toEqual({
      resumesAnalyzed: 42,
      jobsIndexed: 180,
      companiesIndexed: 35,
      registeredDevelopers: 15,
      limits: {
        dailyResumeScans: SYSTEM_LIMITS.DAILY_RESUME_SCANS,
        freeTierSavedJobs: SYSTEM_LIMITS.FREE_TIER_SAVED_JOBS,
      },
    });
  });

  it('caches stats for 10 minutes across repeated calls', async () => {
    await service.getStats();
    await service.getStats();

    expect(mockResumeRepo.count).toHaveBeenCalledTimes(1);
    expect(mockJobRepo.count).toHaveBeenCalledTimes(1);
    expect(mockUserRepo.count).toHaveBeenCalledTimes(1);
    expect(mockGetRawOne).toHaveBeenCalledTimes(1);
  });
});
