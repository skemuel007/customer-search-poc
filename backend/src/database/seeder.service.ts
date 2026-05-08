import { Injectable, Logger, OnApplicationBootstrap } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { Customer } from "../customers/customer.entity";

const SEED_CUSTOMERS = [
  { name: "John Smith", email: "john.smith@example.com", accountNumber: "ACC-001" },
  { name: "Sarah Johnson", email: "sarah.johnson@example.com", accountNumber: "ACC-002" },
  { name: "Michael Brown", email: "michael.brown@example.com", accountNumber: "ACC-003" },
  { name: "Emily Davis", email: "emily.davis@example.com", accountNumber: "ACC-004" },
  { name: "David Wilson", email: "david.wilson@example.com", accountNumber: "ACC-005" },
  { name: "Grace Adams", email: "grace.adams@example.com", accountNumber: "ACC-006" },
  { name: "Daniel Thompson", email: "daniel.thompson@example.com", accountNumber: "ACC-007" },
  { name: "Rebecca White", email: "rebecca.white@example.com", accountNumber: "ACC-008" },
  { name: "Samuel Green", email: "samuel.green@example.com", accountNumber: "ACC-009" },
  { name: "Hannah Clark", email: "hannah.clark@example.com", accountNumber: "ACC-010" },
];

@Injectable()
export class SeederService implements OnApplicationBootstrap {
  private readonly logger = new Logger(SeederService.name);

  constructor(
    @InjectRepository(Customer)
    private readonly customerRepo: Repository<Customer>,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    const count = await this.customerRepo.count();
    if (count > 0) {
      this.logger.log(`Seed skipped — ${count} customers already exist`);
      return;
    }

    await this.customerRepo.save(
      SEED_CUSTOMERS.map((c) => this.customerRepo.create(c)),
    );
    this.logger.log(`Seeded ${SEED_CUSTOMERS.length} customers`);
  }
}
