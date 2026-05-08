import { Injectable, NotFoundException, BadRequestException, ConflictException } from '@nestjs/common';
import { UsersRepository } from './users.repository';
import { User } from './entities/user.entity';
import { Profile } from './entities/profile.entity';
import { RedisService } from '../../database/redis.service';
import { JwtService } from '@nestjs/jwt';

@Injectable()
export class UsersService {
  constructor(
    private usersRepository: UsersRepository,
    private redisService: RedisService,
    private jwtService: JwtService,
  ) {}

  async create(userData: any): Promise<User> {
    return this.usersRepository.create(userData);
  }

  async findByEmail(email: string): Promise<User | null> {
    return this.usersRepository.findByEmail(email);
  }

  async findById(id: string): Promise<User | null> {
    return this.usersRepository.findById(id);
  }

  async findByEmailOrUsername(email: string, username: string): Promise<User | null> {
    return this.usersRepository.findByEmailOrUsername(email, username);
  }

  async update(id: string, updateData: any): Promise<User | null> {
    return this.usersRepository.update(id, updateData);
  }

  async delete(id: string): Promise<any> {
    await this.usersRepository.deleteProfile(id);
    return this.usersRepository.delete(id);
  }

  // Profile Management
  async createProfile(userId: string, profileData: any): Promise<Profile> {
    const existingProfile = await this.usersRepository.findProfileByUserId(userId);
    if (existingProfile) {
      throw new ConflictException('Profile already exists for this user');
    }

    return this.usersRepository.createProfile({
      ...profileData,
      user: { id: userId },
      isComplete: true,
    });
  }

  async getProfile(userId: string): Promise<Profile> {
    const profile = await this.usersRepository.findProfileByUserId(userId);
    if (!profile) {
      throw new NotFoundException('Profile not found');
    }
    return profile;
  }

  async updateProfile(userId: string, updateData: any): Promise<Profile> {
    const profile = await this.usersRepository.updateProfile(userId, updateData);
    if (!profile) {
      throw new NotFoundException('Profile not found');
    }
    return profile;
  }

  async findByUsername(username: string, requestingUserId?: string): Promise<Profile> {
    const user = await this.usersRepository.findActiveByUsername(username);
    if (!user) {
      throw new NotFoundException('User not found');
    }

    const profile = await this.usersRepository.findProfileByUserId(user.id);
    if (!profile) {
      throw new NotFoundException('Profile not found');
    }

    // In a real app, we might filter fields here if it's not the owner
    // For now, returning the profile as is, similar to before but without Mongoose projections
    return profile;
  }

  async softDelete(id: string): Promise<any> {
    return this.usersRepository.update(id, { deletedAt: new Date(), isActive: false });
  }

  async deactivate(id: string, token?: string): Promise<any> {
    if (token) {
      const decoded: any = this.jwtService.decode(token);
      if (decoded && decoded.exp) {
        const ttl = decoded.exp - Math.floor(Date.now() / 1000);
        if (ttl > 0) {
          await this.redisService.blacklistToken(token, ttl);
        }
      }
    }
    return this.usersRepository.update(id, { isActive: false, deactivatedAt: new Date() });
  }

  async reactivate(id: string): Promise<any> {
    return this.usersRepository.update(id, { isActive: true, deactivatedAt: null });
  }

  async updateAvatar(userId: string, avatarUrl: string): Promise<Profile> {
    return this.updateProfile(userId, { avatarUrl });
  }

  async removeAvatar(userId: string): Promise<Profile> {
    const profile = await this.usersRepository.findProfileByUserId(userId);
    if (!profile?.avatarUrl) {
      throw new BadRequestException('User does not have an avatar');
    }

    return this.updateProfile(userId, { avatarUrl: null });
  }

  async searchUsers(query: string) {
    return this.usersRepository.search(query);
  }
}
