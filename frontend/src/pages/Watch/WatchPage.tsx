import { useState } from 'react';
import { useLocation, useParams, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../../app/providers/AuthProvider';
import { useActiveProfile } from '../../app/providers/ProfileProvider';
import { AddonSources } from '../../components/AddonSources/AddonSources';
import { useHasAddons } from '../../hooks/queries/useAddons';
import { wantsOpenSources } from '../../services/addons/target';
import { MyListButton } from '../../components/MyListButton/MyListButton';
import { MediaCard } from '../../components/MediaCard/MediaCard';
import { Section } from '../../components/Section/Section';
import { TitleDetailHero } from '../../components/TitleDetailHero/TitleDetailHero';
import { Button } from '../../shared/components/Button/Button';
import { Modal } from '../../shared/components/Modal/Modal';
import { PlayerApiSelector, type StreamingApi } from './components/PlayerApiSelector';
import { WatchProgressPanel } from './components/WatchProgressPanel';
import { HttpError } from '../../shared/api/httpClient';
import { Panel } from '../../shared/components/ui/Panel';
import { LoginForm } from '../../features/auth/components/LoginForm/LoginForm';
import {
  metadataService,
  playerService,
  subtitleService,
} from '../../services/api';
import { PageShell } from '../../shared/components/ui/PageShell';
import { PosterSkeleton } from '../../shared/components/ui/PosterSkeleton';
import { tmdbImage, yearOf } from '../../shared/utils/tmdbImage';

export const WatchPage = () => {
  const { videoId } = useParams<{ videoId: string }>();
  const navigate = useNavigate();
  const movieId = Number(videoId);
  const isValidId = Number.isInteger(movieId) && movieId > 0;
  const { user } = useAuth();
  const { activeProfileId } = useActiveProfile();

  const {
    data: movie,
    isLoading: loadingMovie,
    isError: movieError,
    error: movieLoadError,
    refetch: refetchMovie,
  } = useQuery({
    queryKey: ['metadata', movieId],
    queryFn: () => metadataService.getMovie(movieId),
    enabled: isValidId,
    retry: false,
  });

  const {
    data: embedSource,
    isLoading: loadingEmbed,
    isError: embedError,
    refetch: refetchEmbed,
  } = useQuery({
    queryKey: ['player', movie?.id ?? movieId, movie?.imdbId],
    queryFn: () => playerService.getEmbed(movie!.id, movie?.imdbId ?? undefined),
    enabled: Boolean(movie && user) && isValidId,
    retry: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    staleTime: 300000,
  });

  const { data: brazilDubInfo } = useQuery({
    queryKey: ['brazilian-dub', movie?.id],
    queryFn: () => metadataService.getBrazilianDubInfo(movie!.id),
    enabled: Boolean(movie?.id),
    staleTime: 24 * 60 * 60 * 1000, // 24h
  });

  const {
    data: subtitles = [],
    isLoading: loadingSubtitles,
  } = useQuery({
    queryKey: ['subtitles', movieId],
    queryFn: () => subtitleService.search({ movieId }),
    enabled: Boolean(movie),
  });

  const [isApiSelectorOpen, setIsApiSelectorOpen] = useState(wantsOpenSources(useLocation().state));
  const hasAddons = useHasAddons();

  const handleOpenPlayer = () => {
    setIsApiSelectorOpen(true);
  };

  const handleApiSelect = (api: StreamingApi, url: string) => {
    if (api === 'superflix' && movie?.imdbId) {
      // Para SuperFlix, navegar para a página dedicada com iframe
      const normalizedImdbId = movie.imdbId.startsWith('tt') 
        ? movie.imdbId 
        : `tt${movie.imdbId}`;
      navigate(`/player/superflix/${normalizedImdbId}`);
    } else if (api === 'pomfy' && movie) {
      // A Pomfy bloqueia acesso direto: só toca incorporada no iframe do CryoFlix.
      navigate(`/player/pomfy/${movie.id}`);
    } else {
      // Os demais provedores abrem em nova aba
      window.open(url, '_blank', 'noopener,noreferrer');
    }
    setIsApiSelectorOpen(false);
  };

  if (!videoId || !isValidId) {
    return (
      <PageShell>
        <p className="text-muted">Selecione um conteúdo válido para assistir.</p>
      </PageShell>
    );
  }

  if (loadingMovie) {
    return (
      <PageShell>
        <p className="text-muted">Carregando informações do título...</p>
      </PageShell>
    );
  }

  if (movieError || !movie) {
    const missing = movieLoadError instanceof HttpError && movieLoadError.status === 404;
    return (
      <PageShell>
        <div className="flex flex-col items-start gap-3" role="alert">
          <p className="text-muted">
            {missing
              ? 'Filme não encontrado.'
              : 'Não foi possível carregar os dados do filme. Tente novamente.'}
          </p>
          {!missing ? (
            <Button onClick={() => void refetchMovie()}>Tentar carregar filme novamente</Button>
          ) : null}
          <Button variant="secondary" onClick={() => navigate('/catalog')}>
            Voltar ao catálogo
          </Button>
          {user ? (
            <WatchProgressPanel
              key={`${activeProfileId}:${movieId}`}
              movieId={movieId}
            />
          ) : null}
        </div>
      </PageShell>
    );
  }

  const heroProps = {
    title: movie.title,
    backdropUrl: tmdbImage(movie.backdropPath, 'w1280'),
    meta: [
      yearOf(movie.releaseDate)?.toString(),
      brazilDubInfo?.hasBrazilianDub ? 'Dublagem BR oficial' : null,
    ],
    voteAverage: movie.voteAverage,
    overview: movie.overview,
  };

  if (!user) {
    return (
      <div className="flex flex-col gap-8">
        <TitleDetailHero key={movie.id} {...heroProps} />
        <div className="mx-auto flex w-full max-w-md flex-col gap-6 px-[4vw] pb-16 sm:px-0">
          <div>
            <h2 className="text-lg font-semibold text-text sm:text-xl">Faça login para assistir</h2>
            <p className="mt-1 text-sm text-muted">Entre para assistir {movie.title} e salvar onde você parou.</p>
          </div>
          <Panel>
            <LoginForm />
          </Panel>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-10 pb-8">
      <TitleDetailHero
        key={movie.id}
        {...heroProps}
        actions={
          <>
            {loadingEmbed ? (
              <Button disabled>Preparando player…</Button>
            ) : embedError || !embedSource ? (
              <Button variant="secondary" onClick={() => void refetchEmbed()}>
                Tentar carregar o player
              </Button>
            ) : (
              <Button onClick={handleOpenPlayer}>▶ Assistir</Button>
            )}
            {hasAddons && !embedSource ? <Button onClick={handleOpenPlayer}>▶ Assistir pelos addons</Button> : null}
            <MyListButton key={movie.id} mediaType="movie" id={movie.id} />
          </>
        }
      />
      {embedError ? (
        <p role="alert" className="-mt-6 px-[4vw] text-sm text-muted">
          Não foi possível gerar o embed do player. Tente de novo em instantes.
        </p>
      ) : null}
      {embedSource || hasAddons ? (
        <Modal isOpen={isApiSelectorOpen} onClose={() => setIsApiSelectorOpen(false)} title="Escolher API de Streaming">
          <div className="flex flex-col gap-6">
            {embedSource ? (
              <PlayerApiSelector
                imdbId={movie?.imdbId}
                movieId={movie.id}
                movieTitle={movie.title}
                superEmbedUrl={embedSource.embedUrl}
                onSelect={handleApiSelect}
                onClose={() => setIsApiSelectorOpen(false)}
              />
            ) : null}
            {hasAddons ? (
              <AddonSources target={{ title: movie.title, tmdbId: movie.id, imdbId: movie.imdbId ?? null }} />
            ) : null}
          </div>
        </Modal>
      ) : null}
      <div className="flex max-w-4xl flex-col gap-10 px-[4vw]">
        {embedSource?.quality ? <p className="text-xs text-muted">Qualidade: {embedSource.quality}</p> : null}
        <WatchProgressPanel key={`${activeProfileId}:${movieId}`} movieId={movieId} />
        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold text-text">Legendas PT-BR</h2>
          {loadingSubtitles ? (
            <p className="text-muted">Buscando legendas...</p>
          ) : subtitles.length ? (
            <ul className="flex flex-col gap-2">
              {subtitles.map((subtitle) => (
                <li
                  key={subtitle.id}
                  className="flex items-center justify-between gap-4 rounded-lg border border-text/10 bg-surface px-4 py-3"
                >
                  <span className="text-sm text-muted">
                    {subtitle.format.toUpperCase()} •{' '}
                    {subtitle.isHighQuality ? 'Alta qualidade' : 'Disponível'} •{' '}
                    {subtitle.downloadCount} downloads
                  </span>
                  <a
                    href={subtitleService.getDownloadUrl(subtitle.fileId)}
                    target="_blank"
                    rel="noreferrer"
                    className="text-sm font-medium text-frost hover:underline"
                  >
                    Baixar
                  </a>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-muted">Nenhuma legenda em PT-BR encontrada.</p>
          )}
        </section>
      </div>
      <Recommendations movieId={movieId} />
    </div>
  );
};

const Recommendations = ({ movieId }: { movieId: number }) => {
  const { data: recommendations = [], isLoading } = useQuery({
    queryKey: ['recommendations', movieId],
    queryFn: () => metadataService.getRecommendations(movieId),
    enabled: Boolean(movieId),
  });

  if (isLoading) {
    return (
      <Section title="Parecidos">
        {[...Array(6)].map((_, index) => <PosterSkeleton key={index} shape="landscape" />)}
      </Section>
    );
  }
  if (!recommendations.length) return null;

  return (
    <Section title="Parecidos">
      {recommendations.map((recommendation) => (
        <MediaCard
          key={recommendation.id}
          title={recommendation.title}
          href={`/watch/${recommendation.id}`}
          backdropUrl={tmdbImage(recommendation.backdropPath, 'w780')}
          posterUrl={recommendation.posterUrl}
          year={yearOf(recommendation.releaseDate)}
          voteAverage={recommendation.voteAverage}
        />
      ))}
    </Section>
  );
};
