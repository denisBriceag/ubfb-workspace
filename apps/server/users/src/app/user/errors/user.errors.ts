export class UserDeletedError extends Error {
  constructor(identityId: string) {
    super(`User with identity "${identityId}" is deleted`);

    this.name = UserDeletedError.name;
  }
}

export class UserNotFoundError extends Error {
  constructor() {
    super('User not found');

    this.name = UserNotFoundError.name;
  }
}
