import { ArrayMinSize, IsArray, IsString, IsUUID, MaxLength, MinLength } from "class-validator";

export class CreateGroupConversationDto {
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  title!: string;

  @IsArray()
  @ArrayMinSize(1)
  @IsUUID("4", { each: true })
  memberIds!: string[];
}
