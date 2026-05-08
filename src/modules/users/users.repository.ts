import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, IsNull, ILike, MoreThan } from 'typeorm';
import { User } from './entities/user.entity';
import { Profile } from './entities/profile.entity';

@Injectable()
export class UsersRepository {
  constructor(
    @InjectRepository(User) private userRepository: Repository<User>,
    @InjectRepository(Profile) private profileRepository: Repository<Profile>,
  ) {}

  // User queries
  async create(userData: any): Promise<User> {
    const newUser = this.userRepository.create(userData as object);
    return this.userRepository.save(newUser);
  }

  async findById(id: string): Promise<User | null> {
    return this.userRepository.findOne({
      where: { id, deletedAt: IsNull() },
    });
  }

  async findByEmail(email: string): Promise<User | null> {
    return this.userRepository.findOne({
      where: { email, deletedAt: IsNull() },
    });
  }

  async findByUsername(username: string): Promise<User | null> {
    return this.userRepository.findOne({
      where: { username, deletedAt: IsNull() },
    });
  }

  async findActiveByUsername(username: string): Promise<User | null> {
    return this.userRepository.findOne({
      where: {
        username,
        isActive: true,
        deletedAt: IsNull(),
      },
    });
  }

  async findByResetToken(token: string): Promise<User | null> {
    return this.userRepository.findOne({
      where: {
        resetPasswordToken: token,
        resetPasswordExpires: MoreThan(new Date()),
      },
    });
  }

  async findByEmailOrUsername(email: string, username: string): Promise<User | null> {
    return this.userRepository.findOne({
      where: [
        { email, deletedAt: IsNull() },
        { username, deletedAt: IsNull() },
      ],
    });
  }

  async update(id: string, updateData: any): Promise<User | null> {
    await this.userRepository.update(id, updateData);
    return this.findById(id);
  }

  async delete(id: string): Promise<any> {
    return this.userRepository.delete(id);
  }

  async search(query: string, limit = 10): Promise<any[]> {
    return this.userRepository
      .createQueryBuilder('user')
      .leftJoinAndSelect('user.profile', 'profile')
      .where('user.isActive = :isActive', { isActive: true })
      .andWhere('user.deletedAt IS NULL')
      .andWhere(
        '(user.username ILIKE :query OR profile.fullName ILIKE :query)',
        { query: `%${query}%` },
      )
      .select([
        'user.id',
        'user.username',
        'profile.fullName',
        'profile.avatarUrl',
      ])
      .limit(limit)
      .getRawMany();
  }

  // Profile queries
  async createProfile(profileData: any): Promise<Profile> {
    const profile = this.profileRepository.create(profileData as object);
    return this.profileRepository.save(profile);
  }

  async findProfileByUserId(
    userId: string,
  ): Promise<Profile | null> {
    return this.profileRepository.findOne({
      where: { user: { id: userId } },
      relations: ['user'],
    });
  }

  async updateProfile(userId: string, updateData: any): Promise<Profile | null> {
    const profile = await this.profileRepository.findOne({
      where: { user: { id: userId } },
    });
    if (!profile) return null;

    Object.assign(profile, updateData);
    return this.profileRepository.save(profile);
  }

  async deleteProfile(userId: string): Promise<any> {
    const profile = await this.profileRepository.findOne({
      where: { user: { id: userId } },
    });
    if (profile) {
      return this.profileRepository.remove(profile);
    }
  }
}
