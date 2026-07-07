import { describe, it, expect } from 'vitest';
import { chunkArray } from './batching';

describe('Batching Utility', () => {
  it('should split an array into correct sized chunks', () => {
    const arr = [1, 2, 3, 4, 5, 6, 7, 8];
    const chunks = chunkArray(arr, 3);

    expect(chunks.length).toBe(3);
    expect(chunks[0]).toEqual([1, 2, 3]);
    expect(chunks[1]).toEqual([4, 5, 6]);
    expect(chunks[2]).toEqual([7, 8]);
  });

  it('should handle empty arrays', () => {
    const chunks = chunkArray([], 5);
    expect(chunks.length).toBe(0);
  });

  it('should handle chunks larger than the array length', () => {
    const arr = [1, 2, 3];
    const chunks = chunkArray(arr, 10);

    expect(chunks.length).toBe(1);
    expect(chunks[0]).toEqual([1, 2, 3]);
  });
});
