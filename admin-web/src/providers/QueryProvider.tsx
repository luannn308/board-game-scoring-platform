'use client';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState } from 'react';

export default function QueryProvider({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            // Dữ liệu sẽ được coi là "cũ" sau 5 phút
            staleTime: 5 * 60 * 1000,
            // Giữ dữ liệu trong cache 30 phút kể cả khi không sử dụng
            gcTime: 30 * 60 * 1000,
            // Không fetch lại khi focus vào cửa sổ (giảm request thừa)
            refetchOnWindowFocus: false,
            // Thử lại tối đa 1 lần nếu lỗi
            retry: 1,
          },
        },
      })
  );

  return (
    <QueryClientProvider client={queryClient}>
      {children}
    </QueryClientProvider>
  );
}
