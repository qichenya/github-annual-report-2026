const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';

export interface CommitData {
  message: string;
  date: string;
}

export interface RepositoryData {
  name: string;
  description: string;
  language: string;
  commits2026: number;
  stargazerCount: number;
  recentCommits: Array<{ message: string }>;
}

export async function generateAIAnalysisStream(
  commits: CommitData[],
  repositories: RepositoryData[],
  style: string,
  onChunk: (chunk: string) => void,
  onComplete: () => void,
  onError?: (error: Error) => void
): Promise<void> {
  try {
    const response = await fetch(
      `${API_BASE}/ai-analysis/stream`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'text/event-stream',
        },
        body: JSON.stringify({ commits, repositories, style }),
      }
    );

    if (!response.ok) {
      let message = `AI 服务请求失败 (${response.status})`;
      try {
        const data = await response.json();
        if (data?.error) message = data.error;
      } catch {
        // Keep the HTTP status fallback when the error body is not JSON.
      }
      throw new Error(message);
    }

    const reader = response.body?.getReader();
    if (!reader) {
      throw new Error('No readable stream');
    }

    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      const { done, value } = await reader.read();
      
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n\n');
      buffer = lines.pop() || '';

      for (const line of lines) {
        if (line.startsWith('data: ')) {
          try {
            const data = JSON.parse(line.substring(6));
            if (data.content) {
              onChunk(data.content);
            }
            if (data.done) {
              onComplete();
              return;
            }
          } catch (e) {
            // Ignore parse errors
          }
        }
      }
    }

    onComplete();
  } catch (error) {
    if (onError) {
      onError(error as Error);
    }
  }
}
