import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  getFavorites,
  isFavorite,
  removeFavorite,
  toggleFavorite,
  type FavoriteGuide,
} from '../src/lib/favorites';

jest.mock('@react-native-async-storage/async-storage', () =>
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const guide: FavoriteGuide = {
  id: 'g1',
  title: 'Oil change guide',
  slug: 'oil-change',
  summary: 'How to change oil',
  category: 'Maintenance',
  publishedAt: '2026-01-01T00:00:00.000Z',
};

const otherGuide: FavoriteGuide = { ...guide, id: 'g2', title: 'Tire care' };

describe('favorites storage', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
  });

  it('adds and removes a favorite', async () => {
    let favs = await toggleFavorite('user-1', guide);
    expect(favs).toHaveLength(1);
    expect(await isFavorite('user-1', 'g1')).toBe(true);

    favs = await toggleFavorite('user-1', guide);
    expect(favs).toHaveLength(0);
    expect(await isFavorite('user-1', 'g1')).toBe(false);
  });

  it('persists favorites across reads', async () => {
    await toggleFavorite('user-1', guide);
    await toggleFavorite('user-1', otherGuide);
    const favs = await getFavorites('user-1');
    expect(favs.map((f) => f.id).sort()).toEqual(['g1', 'g2']);
  });

  it('separates favorites per user account', async () => {
    await toggleFavorite('user-1', guide);
    expect(await getFavorites('user-2')).toEqual([]);
    expect(await isFavorite('user-2', 'g1')).toBe(false);
  });

  it('removeFavorite deletes only the given guide', async () => {
    await toggleFavorite('user-1', guide);
    await toggleFavorite('user-1', otherGuide);
    const favs = await removeFavorite('user-1', 'g1');
    expect(favs.map((f) => f.id)).toEqual(['g2']);
  });

  it('returns an empty list for missing or corrupt storage', async () => {
    expect(await getFavorites('user-9')).toEqual([]);
    await AsyncStorage.setItem('autolink.favorites.user-9', '{not json');
    expect(await getFavorites('user-9')).toEqual([]);
    await AsyncStorage.setItem(
      'autolink.favorites.user-9',
      JSON.stringify([{ bad: true }, guide]),
    );
    const favs = await getFavorites('user-9');
    expect(favs).toHaveLength(1);
    expect(favs[0].id).toBe('g1');
  });
});
