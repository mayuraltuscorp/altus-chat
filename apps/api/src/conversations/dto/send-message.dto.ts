import { ArrayMaxSize, IsArray, IsIn, IsOptional, IsString, IsUUID, MaxLength } from "class-validator";

export class SendMessageDto {
  @IsString()
  @MaxLength(4000)
  body!: string;

  @IsOptional()
  @IsIn(["text", "image", "video", "audio", "voice_note", "document"])
  type?: string;

  @IsOptional()
  @IsUUID()
  replyToId?: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @IsUUID(undefined, { each: true })
  attachmentFileIds?: string[];

  /** Client-generated, stable across retries, so a flaky connection can
   * safely resend without creating a duplicate message. */
  @IsString()
  @MaxLength(100)
  idempotencyKey!: string;
}
