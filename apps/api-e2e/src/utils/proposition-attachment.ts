/** the form travels as a json part of the multipart body, which the generated client types as the object it holds */
export function attachmentForm<Form extends object>(form: Form): Form {
  return new Blob([JSON.stringify(form)], { type: 'application/json' }) as unknown as Form;
}
