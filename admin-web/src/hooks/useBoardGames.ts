import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { boardGameService, BoardGame } from '@/services/board-game.service';

const BOARD_GAMES_KEY = ['board-games'];

export const useBoardGames = (params?: any, options?: { enabled?: boolean }) => {
  return useQuery<{ data: BoardGame[] }>({
    queryKey: [...BOARD_GAMES_KEY, 'list', params],
    queryFn: () => boardGameService.getBoardGames(params),
    enabled: options?.enabled ?? true,
  });
};

export const useBoardGame = (id: string) => {
  return useQuery({
    queryKey: [...BOARD_GAMES_KEY, 'detail', id],
    queryFn: () => boardGameService.getBoardGameById(id),
    enabled: !!id,
  });
};

export const useCreateBoardGame = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: (data: Partial<BoardGame>) => boardGameService.createBoardGame(data),
    onSuccess: () => {
      // Invalidate cache để load lại danh sách mới
      queryClient.invalidateQueries({ queryKey: BOARD_GAMES_KEY });
    },
  });
};

export const useUpdateBoardGame = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<BoardGame> }) => 
      boardGameService.updateBoardGame(id, data),
    onSuccess: (_, variables) => {
      // Invalidate cả danh sách và chi tiết game đó
      queryClient.invalidateQueries({ queryKey: BOARD_GAMES_KEY });
      queryClient.invalidateQueries({ queryKey: [...BOARD_GAMES_KEY, 'detail', variables.id] });
    },
  });
};

export const useDeleteBoardGame = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: (id: string) => boardGameService.deleteBoardGame(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: BOARD_GAMES_KEY });
    },
  });
};
