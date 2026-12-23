export interface ApiError {
  statusCode: number;
  code: string;
  message: string;
  details?: Record<string, unknown>;
}

export interface ApiSuccess<T> {
  data: T;
  meta?: {
    cursor?: string | null;
    hasMore?: boolean;
  };
}

export type ApiResult<T> = ApiSuccess<T> | { error: ApiError };
