import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Page render failed:', error, info);
  }

  render() {
    if (!this.state.error) {
      return this.props.children;
    }

    return (
      <div className="min-h-screen bg-black text-white flex items-center justify-center px-6">
        <div className="max-w-lg w-full bg-[#0a0a0a] border border-white/10 rounded-2xl p-8 text-center">
          <div className="text-5xl mb-4">😵</div>
          <h1 className="text-2xl font-bold mb-3">页面遇到了意外错误</h1>
          <p className="text-gray-400 text-sm mb-6 break-words">
            {this.state.error.message || '未知错误'}
          </p>
          <div className="flex justify-center gap-3">
            <button
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-lg bg-[#10b981] text-black font-medium hover:bg-[#34d399]"
            >
              重新加载
            </button>
            <button
              onClick={() => { window.location.href = '/'; }}
              className="px-4 py-2 rounded-lg border border-white/20 text-gray-300 hover:border-[#10b981]/50"
            >
              返回首页
            </button>
          </div>
        </div>
      </div>
    );
  }
}
