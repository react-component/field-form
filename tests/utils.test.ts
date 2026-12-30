import { move, isSimilar } from '../src/utils/valueUtil';
import NameMap from '../src/utils/NameMap';

describe('utils', () => {
  describe('arrayMove', () => {
    it('move', () => {
      expect(move([0, 1, 2, 3], 0, 2)).toEqual([1, 2, 0, 3]);
      expect(move([0, 1, 2, 3], 3, 1)).toEqual([0, 3, 1, 2]);
      expect(move([0, 1, 2, 3], 1, 1)).toEqual([0, 1, 2, 3]);
      expect(move([0, 1, 2, 3], -1, 3)).toEqual([0, 1, 2, 3]);
      expect(move([0, 1, 2, 3], -1, 5)).toEqual([0, 1, 2, 3]);
      expect(move([0, 1, 2, 3], 1, 5)).toEqual([0, 1, 2, 3]);
      expect(move([0, 1, 2, 3], 0, 0)).toEqual([0, 1, 2, 3]);
      expect(move([0, 1, 2, 3], 0, 1)).toEqual([1, 0, 2, 3]);
      expect(move([0, 1, 2, 3], 1, 0)).toEqual([1, 0, 2, 3]);
      expect(move([0, 1, 2, 3], 2, 3)).toEqual([0, 1, 3, 2]);
      expect(move([0, 1, 2, 3], 3, 3)).toEqual([0, 1, 2, 3]);
      expect(move([0, 1, 2, 3], 3, 2)).toEqual([0, 1, 3, 2]);
    });
  });
  describe('valueUtil', () => {
    it('isSimilar', () => {
      expect(isSimilar(1, 1)).toBeTruthy();
      expect(isSimilar(1, 2)).toBeFalsy();
      expect(isSimilar({}, {})).toBeTruthy();
      expect(isSimilar({ a: 1 }, { a: 2 })).toBeFalsy();
      expect(isSimilar({ a() {} }, { a() {} })).toBeTruthy();
      expect(isSimilar({ a: 1 }, {})).toBeFalsy();
      expect(isSimilar({}, { a: 1 })).toBeFalsy();
      expect(isSimilar({}, null)).toBeFalsy();
      expect(isSimilar(null, {})).toBeFalsy();
    });
  });

  describe('NameMap', () => {
    it('preserves line breaks and colons in nested name paths', () => {
      const map = new NameMap();
      const path = ['items', 0, 'Shipping:\r\naddress'];
      map.set(path, 'Bamboo');

      expect(map.map(({ key }) => key)).toEqual([path]);
    });

    it('update should clean if empty', () => {
      const map = new NameMap();
      map.set(['user', 'name'], 'Bamboo');
      map.set(['user', 'age'], 14);

      expect(map.toJSON()).toEqual({
        'user.name': 'Bamboo',
        'user.age': 14,
      });

      map.update(['user', 'age'], prevValue => {
        expect(prevValue).toEqual(14);
        return null;
      });

      expect(map.toJSON()).toEqual({
        'user.name': 'Bamboo',
      });

      map.set(['user', 'name'], 'Light');
      expect(map.toJSON()).toEqual({
        'user.name': 'Light',
      });
    });

    it('keeps separators within a path segment during lookup and iteration', () => {
      const map = new NameMap<string>();
      const literal = 'Shipping__@field_split__string:address';
      map.set([literal], 'flat');
      map.set(['Shipping', 'address'], 'nested');

      expect(map.get([literal])).toBe('flat');
      expect(map.getAsPrefix(['Shipping'])).toEqual(['nested']);
      expect(map.toJSON()).toEqual({ [literal]: 'flat', 'Shipping.address': 'nested' });
    });

    it('round-trips escaped characters and typed segments', () => {
      const map = new NameMap<string>();
      const paths = [['a|string:b'], ['a', 'b'], ['a%7Cstring:b'], ['%25', 0], ['%25', '0']];
      paths.forEach(path => map.set(path, 'value'));

      expect(map.map(({ key }) => key)).toEqual(paths);
      expect(map.getAsPrefix(['a'])).toEqual(['value']);
    });
  });
});
