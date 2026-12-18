import { IsEnum, IsInt, IsOptional, IsString, IsISO8601, Min, Max, IsArray } from 'class-validator';
import { Type } from 'class-transformer';
import { LogLevel } from '../schemas/log.schema';

export class QueryLogsDto {
  @IsOptional()
  @IsISO8601({ strict: true })
  from?: string; // ISO timestamp

  @IsOptional()
  @IsISO8601({ strict: true })
  to?: string; // ISO timestamp

  @IsOptional()
  @IsEnum(LogLevel)
  level?: LogLevel;

  @IsOptional()
  @IsString()
  source?: string;

  @IsOptional()
  @IsString()
  userId?: string;

  @IsOptional()
  @IsString()
  roomId?: string;

  @IsOptional()
  @IsString()
  operation?: string;

  @IsOptional()
  @IsArray()
  @Type(() => String)
  tags?: string[];

  @IsOptional()
  @IsString()
  q?: string; // search term

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(5000)
  limit?: number = 500;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(10000)
  page?: number = 1; // for simple pagination compatible with Grafana Infinity

  @IsOptional()
  @IsString()
  sort?: 'asc' | 'desc' = 'desc';
}
