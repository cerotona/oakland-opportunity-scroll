export function canonicalPair(first, second) {
  if (!first || !second || first === second) throw new Error('Choose another student.');
  return first < second ? [first, second] : [second, first];
}

export function canAccept(connection, userId) {
  return connection.status === 'pending' &&
    connection.requestedById !== userId &&
    (connection.studentAId === userId || connection.studentBId === userId);
}

export function canMessage(connection, userId) {
  return connection.status === 'accepted' &&
    (connection.studentAId === userId || connection.studentBId === userId);
}

export function normalizeConnectionCode(value) {
  const code = String(value ?? '').trim().toUpperCase();
  if (!/^[A-HJ-NP-Z2-9]{12}$/.test(code)) throw new Error('Enter a 12-character student code.');
  return code;
}

export function cleanMessage(value) {
  const message = String(value ?? '').trim();
  if (!message || message.length > 500) throw new Error('Write a message up to 500 characters.');
  return message;
}
