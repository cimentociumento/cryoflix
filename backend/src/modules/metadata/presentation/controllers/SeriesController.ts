import { Request, Response } from 'express';
import { StatusCodes } from 'http-status-codes';
import { SeriesUseCases } from '../../application/use-cases/SeriesUseCases';
import { searchMoviesSchema } from '../validators/movieSchemas';
import { seasonParamSchema, seriesIdParamSchema } from '../validators/seriesSchemas';

export class SeriesController {
  constructor(private readonly series: SeriesUseCases) {}

  trending = async (_req: Request, res: Response): Promise<void> => {
    res.status(StatusCodes.OK).json(await this.series.trending());
  };

  search = async (req: Request, res: Response): Promise<void> => {
    const { query, page } = searchMoviesSchema.parse(req.query);
    res.status(StatusCodes.OK).json(await this.series.search(query, page));
  };

  show = async (req: Request, res: Response): Promise<void> => {
    const { id } = seriesIdParamSchema.parse(req.params);
    res.status(StatusCodes.OK).json(await this.series.details(id));
  };

  season = async (req: Request, res: Response): Promise<void> => {
    const { id, season } = seasonParamSchema.parse(req.params);
    res.status(StatusCodes.OK).json(await this.series.season(id, season));
  };

  searchAll = async (req: Request, res: Response): Promise<void> => {
    const { query, page } = searchMoviesSchema.parse(req.query);
    res.status(StatusCodes.OK).json(await this.series.searchAll(query, page));
  };
}
