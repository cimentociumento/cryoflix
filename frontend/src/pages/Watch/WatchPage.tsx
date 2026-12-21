import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../../app/providers/AuthProvider';
import { useActiveProfile } from '../../app/providers/ProfileProvider';
import { MyListButton } from '../../components/MyListButton/MyListButton';
import { VideoCard } from '../../components/VideoCard/VideoCard';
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

  const [isApiSelectorOpen, setIsApiSelectorOpen] = useState(false);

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
    } else {
      // Para SuperEmbed e LetsEmbed, abrir em nova aba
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

  if (!user) {
    return (
      <PageShell>
        <div className="mx-auto flex w-full max-w-md flex-col gap-6">
          <div>
            <h2 className="font-display text-3xl text-text">Faça login para assistir</h2>
            <p className="mt-1 text-sm text-muted">
              Entre para assistir {movie.title} e salvar onde você parou.
            </p>
          </div>
          <Panel>
            <LoginForm />
          </Panel>
        </div>
      </PageShell>
    );
  }

  return (
    <PageShell>
      <div className="grid gap-8 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <section className="flex flex-col gap-8">
          {loadingEmbed ? (
            <p className="text-muted">Preparando player seguro...</p>
          ) : embedError || !embedSource ? (
            <div className="flex flex-col items-start gap-3">
              <p className="text-muted">Não foi possível gerar o embed do player.</p>
              <Button variant="secondary" onClick={() => refetchEmbed()}>
                Tentar novamente
              </Button>
            </div>
          ) : (
            <>
              <div className="flex w-full min-h-[60vh] flex-col items-center justify-center rounded-xl border border-text/10 bg-bg/50 px-8 py-12 text-center">
                <div className="mb-8">
                  <svg
                    width="64"
                    height="64"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="mb-4 text-frost"
                  >
                    <polygon points="5 3 19 12 5 21 5 3"></polygon>
                  </svg>
                  <h2 className="mb-2 text-2xl">Assistir {movie.title}</h2>
                  <p className="mb-6 text-[0.95rem] opacity-80">
                    Clique no botão abaixo para escolher uma API de streaming
                  </p>
                </div>
                <Button onClick={handleOpenPlayer} className="!px-10 !py-4 !text-base">
                  ▶ Assistir agora
                </Button>
                {embedSource.quality && (
                  <p className="mt-4 text-[0.85rem] opacity-60">
                    Qualidade: {embedSource.quality}
                  </p>
                )}
              </div>
              <Modal
                isOpen={isApiSelectorOpen}
                onClose={() => setIsApiSelectorOpen(false)}
                title="Escolher API de Streaming"
              >
                <PlayerApiSelector
                  imdbId={movie?.imdbId}
                  movieId={movie.id}
                  movieTitle={movie.title}
                  superEmbedUrl={embedSource.embedUrl}
                  onSelect={handleApiSelect}
                  onClose={() => setIsApiSelectorOpen(false)}
                />
              </Modal>
              <div className="flex flex-col gap-2">
                <h1 className="font-display text-3xl text-text">{movie.title}</h1>
                <MyListButton key={movie.id} mediaType="movie" id={movie.id} />
                <p className="text-muted">{movie.overview}</p>
                <small className="text-xs text-muted">
                  Lançamento:{' '}
                  {movie.releaseDate
                    ? new Date(movie.releaseDate).toLocaleDateString('pt-BR')
                    : 'Indisponível'}{' '}
                  • Nota TMDb: {movie.voteAverage.toFixed(1)}
                </small>
                <div className="mb-2">
                  {brazilDubInfo?.hasBrazilianDub ? (
                    <span className="text-[0.85rem] text-amber">
                      Dublagem BR oficial disponível (dados TMDB)
                    </span>
                  ) : (
                    <span className="text-[0.85rem] text-muted">
                      Informação de dublagem BR oficial indisponível
                    </span>
                  )}
                </div>
              </div>
            </>
          )}
          <WatchProgressPanel
            key={`${activeProfileId}:${movieId}`}
            movieId={movieId}
          />
          <section className="flex flex-col gap-3">
            <h3 className="font-display text-xl text-text">Legendas PT-BR</h3>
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
        </section>
        <aside className="flex flex-col gap-4">
          <h3 className="font-display text-xl text-text">Recomendações</h3>
          <Recommendations movieId={movieId} />
        </aside>
      </div>
    </PageShell>
  );
};

const Recommendations = ({ movieId }: { movieId: number }) => {
  const { data: recommendations = [], isLoading } = useQuery({
    queryKey: ['recommendations', movieId],
    queryFn: () => metadataService.getRecommendations(movieId),
    enabled: Boolean(movieId),
  });

  if (isLoading) {
    return <p className="text-muted">Carregando recomendações...</p>;
  }

  if (!recommendations.length) {
    return <p className="text-muted">Nenhum título relacionado no momento.</p>;
  }

  return (
    <div className="grid grid-cols-2 gap-4">
      {recommendations.slice(0, 4).map((recommendation) => (
        <VideoCard
          key={recommendation.id}
          video={{
            id: recommendation.id,
            title: recommendation.title,
            posterUrl: recommendation.posterUrl ?? undefined,
          }}
          subtitle={recommendation.isHighRated ? 'Alta avaliação' : undefined}
        />
      ))}
    </div>
  );
};

