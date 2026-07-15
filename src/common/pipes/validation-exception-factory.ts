import { BadRequestException } from '@nestjs/common';
import type { ValidationError } from 'class-validator';

export interface ValidationErrorItem {
  property: string;
  message: string;
}

function flatten(
  errors: ValidationError[],
  parentPath = '',
): ValidationErrorItem[] {
  return errors.flatMap((error) => {
    const property = parentPath
      ? `${parentPath}.${error.property}`
      : error.property;

    const messages = error.constraints
      ? Object.values(error.constraints).map((message) => ({
          property,
          message,
        }))
      : [];

    const childMessages = error.children?.length
      ? flatten(error.children, property)
      : [];

    return [...messages, ...childMessages];
  });
}

export function validationExceptionFactory(
  errors: ValidationError[],
): BadRequestException {
  return new BadRequestException(flatten(errors));
}
