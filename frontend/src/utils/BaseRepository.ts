/**
 * Enterprise Generic Repository sử dụng Generics & Utility Types (`Omit`, `Partial`)
 * áp dụng trực tiếp từ Knowledge Base/1-Frontend/JavaScript-TypeScript.md
 */
export interface BaseEntity {
  id: string;
  createdAt: Date;
  updatedAt: Date;
}

export type CreateInput<T extends BaseEntity> = Omit<T, keyof BaseEntity>;

export type UpdateInput<T extends BaseEntity> = { id: string } & Partial<
  Omit<T, keyof BaseEntity>
>;

export class BaseRepository<T extends BaseEntity> {
  private database: Map<string, T> = new Map();

  async findById(id: string): Promise<T | null> {
    return new Promise((resolve) => {
      setTimeout(() => {
        const entity = this.database.get(id);
        resolve(entity ? { ...entity } : null);
      }, 20);
    });
  }

  async findAll(): Promise<T[]> {
    return Array.from(this.database.values());
  }

  async save(input: CreateInput<T>): Promise<T> {
    const id = Math.random().toString(36).substring(2, 9);
    const now = new Date();
    const newEntity = {
      ...(input as Record<string, unknown>),
      id,
      createdAt: now,
      updatedAt: now,
    } as T;

    this.database.set(id, newEntity);
    return newEntity;
  }

  async update(input: UpdateInput<T>): Promise<T> {
    const existing = this.database.get(input.id);
    if (!existing) {
      throw new Error(`Entity with ID ${input.id} not found`);
    }
    const updatedEntity = {
      ...(existing as Record<string, unknown>),
      ...(input as Record<string, unknown>),
      updatedAt: new Date(),
    } as T;

    this.database.set(input.id, updatedEntity);
    return updatedEntity;
  }
}

