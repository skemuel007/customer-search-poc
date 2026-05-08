import { IsEmail, IsOptional, IsString, Matches } from "class-validator";

export class UpdateCustomerDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsEmail()
  email?: string;

  @IsOptional()
  @IsString()
  @Matches(/^[A-Z0-9-]+$/, { message: "accountNumber must be uppercase alphanumeric with dashes" })
  accountNumber?: string;
}
