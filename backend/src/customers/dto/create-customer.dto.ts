import { IsEmail, IsNotEmpty, IsString, Matches } from "class-validator";

export class CreateCustomerDto {
  @IsString()
  @IsNotEmpty()
  name: string;

  @IsEmail()
  email: string;

  @IsString()
  @Matches(/^[A-Z0-9-]+$/, { message: "accountNumber must be uppercase alphanumeric with dashes" })
  accountNumber: string;
}
