import { motion } from 'framer-motion';
import { useAppStore } from '../../store/useAppStore';
import { Button } from '../ui/button';
import { Download, Loader2, RefreshCw } from 'lucide-react';
import { generateReportImage, downloadBlob } from '../../lib/canvas';
import { generateAICommentStream } from '../../lib/aiCommentStream';
import { useState, useEffect, useRef } from 'react';
import { is2026Complete, getProgressText } from '../../lib/timeUtils';

const FALLBACK_COMMENTS: Record<string, string> = {
  zako: '哼，哥哥今年的代码也就那样啦，杂鱼杂鱼~不过嘛，姐姐还是勉强夸你一下，继续加油哦，别被我甩太远了呢！',
  tsundere: '哼，别以为提交了这么多我就会夸你，这只是程序员的本分而已！不过……勉强承认你有点进步吧。才不是在关心你呢，笨蛋。',
  wholesome: '辛苦啦~这一年真的很棒哦，无论遇到什么困难，姐姐都觉得你超级厉害！明年也要继续加油，记得照顾好自己，你是最棒的工程师！',
  praise: '这一年你的努力和成长都很耀眼，每一次提交都是进步的见证。继续保持，未来一定会更好！',
};

export function FinalSlide() {
  const { slidesData, userData, updateAIComment, aiStyle, aiComment, setAIComment } = useAppStore();
  const [isDownloading, setIsDownloading] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [streamingComment, setStreamingComment] = useState('');
  const [generationError, setGenerationError] = useState<string | null>(null);
  const autoGenerationStarted = useRef(false);

  const applyFallbackComment = (message: string) => {
    const fallback = FALLBACK_COMMENTS[aiStyle || 'praise'] || FALLBACK_COMMENTS.praise;
    setGenerationError(message);
    updateAIComment(fallback);
    setAIComment(fallback);
    setStreamingComment(fallback);
    setIsGenerating(false);
  };

  const generateComment = async () => {
    if (!slidesData || !aiStyle || isGenerating) return;

    console.log('开始生成 AI 评论...');
    setIsGenerating(true);
    setGenerationError(null);
    setAIComment(null);
    setStreamingComment('');

    let fullComment = '';

    try {
      await generateAICommentStream(
        slidesData.persona,
        aiStyle,
        slidesData,
        (chunk: string) => {
          fullComment += chunk;
          setStreamingComment(fullComment);
        },
        () => {
          if (!fullComment.trim()) {
            applyFallbackComment('AI 未返回内容');
            return;
          }
          updateAIComment(fullComment);
          setAIComment(fullComment);
          setStreamingComment(fullComment);
          setIsGenerating(false);
        },
        (error: Error) => {
          console.error('Stream failed:', error);
          applyFallbackComment(error.message || 'AI 服务暂时不可用');
        }
      );
    } catch (error) {
      console.error('生成 AI 评论时出错:', error);
      applyFallbackComment(error instanceof Error ? error.message : 'AI 服务暂时不可用');
    }
  };

  useEffect(() => {
    if (aiComment) {
      setStreamingComment(aiComment);
      return;
    }

    // Only auto-generate once per visit. A failed request must not re-trigger
    // this effect in a loop; the user can explicitly retry from the button.
    if (!autoGenerationStarted.current && !isGenerating && slidesData && aiStyle) {
      autoGenerationStarted.current = true;
      void generateComment();
    }
  }, [slidesData, aiStyle, aiComment, isGenerating]);

  if (!slidesData || !userData || !aiStyle) return null;

  const handleDownload = async () => {
    setIsDownloading(true);
    try {
      const blob = await generateReportImage(userData, slidesData);
      const filename = `github-2026-${userData.login}-${aiStyle}.png`;
      downloadBlob(blob, filename);
    } catch (error) {
      console.error('Failed to generate image:', error);
      alert('生成图片失败，请重试');
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <div className="flex items-center justify-center min-h-screen px-4 pb-20">
      <div className="max-w-3xl w-full mx-auto text-center">
        <motion.div
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ type: 'spring', duration: 0.8 }}
          className="mb-12"
        >
          <div className="text-8xl mb-6">🎉</div>
          <h2 className="text-5xl font-bold mb-4">
            {is2026Complete() ? (
              <>
                <span className="neon-green neon-glow">2026</span> 完美收官
              </>
            ) : (
              <>
                <span className="neon-green neon-glow">2026</span> 进行中
              </>
            )}
          </h2>
          {!is2026Complete() && (
            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.5 }}
              className="text-gray-400 text-lg mb-4"
            >
              {getProgressText()}
            </motion.p>
          )}
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="mb-6"
        >
          <div className="bg-[#0a0a0a] border border-white/10 rounded-2xl p-8 min-h-[240px] flex flex-col">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-white">AI 年度总结</h3>
              {!isGenerating && (aiComment || generationError) && (
                <button
                  onClick={generateComment}
                  className="flex items-center gap-2 px-3 py-1.5 text-sm text-[#10b981] hover:text-[#34d399] border border-[#10b981]/30 hover:border-[#10b981]/50 rounded-lg transition-all hover:bg-[#10b981]/10"
                >
                  <RefreshCw className="w-4 h-4" />
                  <span>{generationError ? '重试' : '重新生成'}</span>
                </button>
              )}
            </div>
            <div className="flex-1 flex items-center justify-center">
              {isGenerating && !streamingComment ? (
                <div className="flex flex-col items-center gap-3 text-gray-400">
                  <Loader2 className="w-6 h-6 animate-spin text-[#10b981]" />
                  <span>AI 正在深度分析你的代码和提交记录...</span>
                  <span className="text-xs text-gray-500">这可能需要几秒钟</span>
                </div>
              ) : (
                <div className="w-full">
                  <p className="text-base text-gray-300 leading-relaxed italic max-w-3xl text-left w-full">
                    "{isGenerating ? streamingComment : (aiComment || streamingComment)}"
                    {isGenerating && (
                      <motion.span
                        animate={{ opacity: [1, 0.3, 1] }}
                        transition={{ duration: 0.8, repeat: Infinity }}
                        className="inline-block ml-1 text-[#10b981]"
                      >
                        ▊
                      </motion.span>
                    )}
                  </p>
                  {generationError && (
                    <p className="text-xs text-amber-400/80 text-left mt-3">
                      AI 服务暂时不可用（{generationError}），已显示内置评论。可以点击“重试”重新生成。
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5 }}
          className="flex gap-4 justify-center"
        >
          <Button
            onClick={handleDownload}
            disabled={isDownloading || isGenerating}
            variant="outline"
            className="border-white/20 hover:border-[#10b981]/50"
            size="lg"
          >
            {isDownloading || isGenerating ? (
              <>
                <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                生成中...
              </>
            ) : (
              <>
                <Download className="w-5 h-5 mr-2" />
                下载报告
              </>
            )}
          </Button>
        </motion.div>

        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.7 }}
          className="text-gray-500 mt-12"
        >
          {is2026Complete() ? '继续保持热情，2026 见！' : '继续加油，完成你的2026年目标！'}
        </motion.p>
      </div>
    </div>
  );
}
