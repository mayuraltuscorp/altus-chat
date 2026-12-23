import { IsOptional, IsString, Matches, MaxLength } from "class-validator";

export class AddContactDto {
  @IsString()
  @Matches(/^[a-z0-9_]{3,30}$/, { message: "Enter a valid username" })
  username!: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  nickname?: string;
}
