import {
  toEpisodes,
  toSearchResult,
  toSeriesDetails,
} from '../../src/modules/metadata/infrastructure/adapters/TMDbSeriesMapper';

describe('Mapeamento TMDb para séries', () => {
  it('põe os especiais (temporada 0) no fim e monta as URLs de imagem', () => {
    const details = toSeriesDetails({
      id: 1399, name: 'Game of Thrones', overview: 'Sinopse', first_air_date: '2011-04-17',
      poster_path: '/p.jpg', backdrop_path: '/b.jpg', vote_average: 8.4, imdb_id: 'tt0944947',
      seasons: [
        { season_number: 0, name: 'Especiais', episode_count: 3, air_date: null },
        { season_number: 2, name: 'Temporada 2', episode_count: 10, air_date: '2012-04-01' },
        { season_number: 1, name: 'Temporada 1', episode_count: 10, air_date: '2011-04-17' },
      ],
    });
    expect(details.seasons.map((season) => season.seasonNumber)).toEqual([1, 2, 0]);
    expect(details).toMatchObject({
      id: 1399,
      name: 'Game of Thrones',
      firstAirDate: '2011-04-17',
      imdbId: 'tt0944947',
      posterUrl: 'https://image.tmdb.org/t/p/w500/p.jpg',
      backdropPath: '/b.jpg',
    });
    expect(details.seasons[0]).toEqual({ seasonNumber: 1, name: 'Temporada 1', episodeCount: 10, airDate: '2011-04-17' });
  });

  it('ordena os episódios e trata imagem ausente', () => {
    const episodes = toEpisodes({
      season_number: 1,
      episodes: [
        { season_number: 1, episode_number: 2, name: 'B', overview: '', runtime: null, still_path: null, air_date: null },
        { season_number: 1, episode_number: 1, name: 'A', overview: 'x', runtime: 50, still_path: '/a.jpg', air_date: '2020-01-01' },
      ],
    });
    expect(episodes).toEqual([
      { seasonNumber: 1, episodeNumber: 1, name: 'A', overview: 'x', runtime: 50, stillUrl: 'https://image.tmdb.org/t/p/w300/a.jpg', airDate: '2020-01-01' },
      { seasonNumber: 1, episodeNumber: 2, name: 'B', overview: '', runtime: null, stillUrl: null, airDate: null },
    ]);
  });

  it('dá o mesmo formato a filme e série na busca mista', () => {
    expect(toSearchResult({
      mediaType: 'movie',
      movie: { id: 603, title: 'Matrix', overview: '', release_date: '1999-03-31', poster_path: '/m.jpg', vote_average: 8, genre_ids: [] },
    })).toEqual({
      mediaType: 'movie', id: 603, title: 'Matrix', overview: '', posterUrl: 'https://image.tmdb.org/t/p/w500/m.jpg',
      backdropPath: null, releaseDate: '1999-03-31', voteAverage: 8,
    });
    expect(toSearchResult({
      mediaType: 'tv',
      tv: { id: 70523, name: 'Dark', overview: '', first_air_date: '', poster_path: null, backdrop_path: null, vote_average: 0 },
    })).toEqual({
      mediaType: 'tv', id: 70523, title: 'Dark', overview: '', posterUrl: null, backdropPath: null, releaseDate: null, voteAverage: 0,
    });
  });
});
