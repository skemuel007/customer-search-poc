import { ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { Customer } from "./customer.entity";
import { CreateCustomerDto } from "./dto/create-customer.dto";
import { UpdateCustomerDto } from "./dto/update-customer.dto";

@Injectable()
export class CustomersService {
  constructor(
    @InjectRepository(Customer)
    private readonly repo: Repository<Customer>,
  ) {}

  findAll(): Promise<Customer[]> {
    return this.repo.find({ order: { name: "ASC" } });
  }

  search(query: string): Promise<Customer[]> {
    const q = `%${query.trim()}%`;
    return this.repo
      .createQueryBuilder("c")
      .where("c.name ILIKE :q OR c.email ILIKE :q OR c.account_number ILIKE :q", { q })
      .orderBy("c.name", "ASC")
      .getMany();
  }

  async create(dto: CreateCustomerDto): Promise<Customer[]> {
    const conflict = await this.repo
      .createQueryBuilder("c")
      .where("LOWER(c.email) = LOWER(:email) OR c.account_number = :acct", {
        email: dto.email,
        acct: dto.accountNumber,
      })
      .getOne();
    if (conflict) throw new ConflictException("A customer with that email or account number already exists");

    const customer = this.repo.create(dto);
    await this.repo.save(customer);
    return this.findAll();
  }

  async update(id: string, dto: UpdateCustomerDto): Promise<Customer[]> {
    const customer = await this.repo.findOneBy({ id });
    if (!customer) throw new NotFoundException(`Customer ${id} not found`);

    if (dto.email || dto.accountNumber) {
      const conflict = await this.repo
        .createQueryBuilder("c")
        .where("c.id != :id AND (LOWER(c.email) = LOWER(:email) OR c.account_number = :acct)", {
          id,
          email: dto.email ?? "",
          acct: dto.accountNumber ?? "",
        })
        .getOne();
      if (conflict) throw new ConflictException("A customer with that email or account number already exists");
    }

    Object.assign(customer, dto);
    await this.repo.save(customer);
    return this.findAll();
  }

  async suggestions(query: string): Promise<{ label: string; type: string }[]> {
    if (!query.trim()) return [];
    const customers = await this.search(query);
    const seen = new Set<string>();
    const results: { label: string; type: string }[] = [];

    for (const c of customers) {
      const q = query.toLowerCase();
      if (c.name.toLowerCase().includes(q) && !seen.has(c.name)) {
        seen.add(c.name);
        results.push({ label: c.name, type: "name" });
      }
      if (c.email.toLowerCase().includes(q) && !seen.has(c.email)) {
        seen.add(c.email);
        results.push({ label: c.email, type: "email" });
      }
      if (c.accountNumber.toLowerCase().includes(q) && !seen.has(c.accountNumber)) {
        seen.add(c.accountNumber);
        results.push({ label: c.accountNumber, type: "accountNumber" });
      }
    }

    return results.slice(0, 10);
  }
}
