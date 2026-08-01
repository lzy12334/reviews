/**
 * SmartParser v3 — 重构版
 *
 * 设计原则：
 *   1. 单一真相源：所有正则集中定义，消除 isOptionLine / isPureOptionLine 的重复
 *   2. 严格分块：题目块 = 题目行 → 选项行(可选) → 答案行，不依赖启发式猜测
 *   3. 显式类型标注优先：题目中的文字标注（判断题：/选择X项）优先于答案推测
 *   4. 向后兼容：保留 SmartParser.parse(text, fileName) 接口
 */

var SmartParser = (function () {
  'use strict';

  // ============================================================
  // 常量定义 — 所有正则/字典的单一真相源
  // ============================================================

  // 题目编号：1.  1、 1)  1） 1】
  var RE_Q_NUMBER = /^\d+[\.\、\)\】]/;

  // 选项行：大写或小写字母 + 分隔符 + 内容
  var RE_OPTION_LETTER = /^([A-Za-z])[\.\、\)\：:]\s*/;

  // 答案行前缀
  var RE_ANSWER_PREFIX = /^(答案|正确答案)[：:]\s*/;

  // 章节标题
  var RE_CHAPTER = /^(#+\s|第[一二三四五六七八九十\d]+[章节课]|([一二三四五六七八九十]+[、.])|(模块\s*\d+))/;

  // 填空题空位标记
  var RE_BLANK = /_{6,}/;

  // 判断题文字前缀（题目文本中）
  var RE_JUDGE_PREFIX = /^判断题[：:]/;

  // 多选提示
  var RE_MULTI_HINT = /[（(]?\s*(请)?\s*选择\s*(两|多|三|四|五|六|[2-6])\s*项\s*[）).。]?/;

  // 简答题结尾
  var RE_ESSAY_ENDING = /[？?]\s*$/;
  var RE_ESSAY_KEYWORD = /(是什么|有哪些|包括哪些|简述|说明|解释|论述|分析)[？?]?\s*$/;

  // 判断题答案值
  var JUDGE_TRUE  = ['对','正确','√','T','TRUE','是','1'];
  var JUDGE_FALSE = ['错','错误','×','F','FALSE','否','0'];
  var JUDGE_ALL = JUDGE_TRUE.concat(JUDGE_FALSE);

  // ============================================================
  // 工具函数
  // ============================================================

  function decodeHtmlEntities(text) {
    return text
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&amp;/g, '&')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'");
  }

  function isBlank(str) {
    return !str || str.trim().length === 0;
  }

  // ============================================================
  // 行分类函数 — 单一职责，无歧义
  // ============================================================

  /** 是否为章节/模块标题 */
  function isChapterTitle(line) {
    return RE_CHAPTER.test(line);
  }

  /** 是否为选项行（A.xxx  B、xxx  c)xxx 等） */
  function isOptionLine(line) {
    return RE_OPTION_LETTER.test(line);
  }

  /** 是否为答案行 */
  function isAnswerLine(line) {
    if (RE_ANSWER_PREFIX.test(line)) return true;
    // 独立成行的判断题答案
    var trimmed = line.trim();
    if (trimmed.length <= 6 && JUDGE_ALL.indexOf(trimmed.toUpperCase()) !== -1) return true;
    return false;
  }

  /** 是否为题目起始行 */
  function isQuestionStart(line, allLines, currentIndex) {
    // 必须先排除选项行
    if (isOptionLine(line)) return false;
    // 排除答案行
    if (isAnswerLine(line)) return false;

    // 模式1：数字编号开头（1.  1、 1)  1） 1】）
    if (RE_Q_NUMBER.test(line)) return true;

    // 模式2：以（ ）或( )开头/包含 — 常见于无编号的中文试卷
    // 条件：行首就是（ ）或包含（ ），且下一行是选项或答案
    if (/^[（(]\s*[）)]/.test(line) || line.indexOf('（ ）') !== -1 || line.indexOf('( )') !== -1) {
      if (currentIndex !== undefined && allLines && currentIndex + 1 < allLines.length) {
        var next = allLines[currentIndex + 1];
        if (isOptionLine(next) || isAnswerLine(next)) return true;
      }
      // 没有上下文时，宽松匹配（preprocess后的独立行）
      return true;
    }

    return false;
  }

  // ============================================================
  // 提取函数
  // ============================================================

  /** 从题目行提取纯题目文本 */
  function extractQuestionText(line) {
    var text = line
      .replace(RE_Q_NUMBER, '')       // 去编号
      .replace(/^第\d+题\s*/, '')     // 去"第X题"
      .replace(/^判断题[：:]\s*/, '') // 去"判断题："前缀
      .replace(RE_ANSWER_PREFIX, '')  // 去行内答案
      .trim();
    return text;
  }

  /** 提取行内答案（题目和答案在同一行的情况） */
  function extractInlineAnswer(line) {
    var match = line.match(/答案[：:]\s*(.+)/);
    return match ? match[1].trim() : null;
  }

  /** 从选项行提取纯选项文本 */
  function extractOptionText(line) {
    return line.replace(RE_OPTION_LETTER, '').trim();
  }

  /** 从多行中收集选项 */
  function extractOptions(lines) {
    var options = [];
    for (var i = 1; i < lines.length; i++) {
      var line = lines[i];
      if (isAnswerLine(line)) break;       // 遇到答案行停止
      if (isOptionLine(line)) {
        options.push(extractOptionText(line));
      }
      // 非选项非答案的行跳过（可能是换了行的题目续行等）
    }
    return options;
  }

  /** 从答案行提取原始答案字符串 */
  function extractAnswerRaw(lines) {
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i];
      var m = line.match(RE_ANSWER_PREFIX);
      if (m) return line.substring(m[0].length).trim();
    }
    // 兜底：最后一行如果是判断题答案值
    if (lines.length > 0) {
      var last = lines[lines.length - 1].trim();
      if (last.length <= 6 && JUDGE_ALL.indexOf(last.toUpperCase()) !== -1) return last;
    }
    return null;
  }

  // ============================================================
  // 题型判定 — 显式标注 > 结构特征 > 答案推测
  // ============================================================

  /** 题目文本是否含多选提示 */
  function hasMultiSelectHint(text) {
    return RE_MULTI_HINT.test(text);
  }

  /** 判定答案是否为多选（多个字母或分隔符） */
  function isMultiAnswer(rawAnswer) {
    if (!rawAnswer) return false;
    var cleaned = rawAnswer.replace(/[\s,，、]/g, '');
    // 多个连续字母如 ACD, BCE
    if (/^[A-Za-z]{2,}$/.test(cleaned)) return true;
    // 有分隔符
    if (/[、,，]/.test(rawAnswer)) return true;
    return false;
  }

  /** 判定答案是否为判断题答案值 */
  function isJudgeAnswer(rawAnswer) {
    if (!rawAnswer) return false;
    var a = rawAnswer.trim();
    if (JUDGE_ALL.indexOf(a) !== -1) return true;
    if (JUDGE_ALL.indexOf(a.toUpperCase()) !== -1) return true;
    return false;
  }

  /** 识别题型：返回 'choice' | 'multi' | 'judge' | 'fill' | 'short_answer' */
  function identifyType(questionText, options, rawAnswer) {
    var hasOpts = options && options.length >= 3;

    // ---- 选择题（有选项）----
    if (hasOpts) {
      // 显式多选标注
      if (hasMultiSelectHint(questionText)) return 'multi';
      // 答案含多个字母
      if (isMultiAnswer(rawAnswer)) return 'multi';
      return 'choice';
    }

    // ---- 判断题 ----
    // 显式"判断题："前缀
    if (RE_JUDGE_PREFIX.test(questionText)) return 'judge';
    // 答案是判断值
    if (isJudgeAnswer(rawAnswer)) return 'judge';
    // 文本含判断关键词
    if (/是否|能否|是非/.test(questionText)) return 'judge';

    // ---- 填空题 ----
    if (RE_BLANK.test(questionText)) return 'fill';

    // ---- 简答题 ----
    if (RE_ESSAY_ENDING.test(questionText)) return 'short_answer';
    if (RE_ESSAY_KEYWORD.test(questionText)) return 'short_answer';

    // 默认：兜底为简答题
    return 'short_answer';
  }

  // ============================================================
  // 答案规范化
  // ============================================================

  function normalizeAnswer(qType, rawAnswer, optionCount) {
    if (!rawAnswer) return null;

    if (qType === 'choice') {
      var letter = rawAnswer.toUpperCase().replace(/[^A-Z]/g, '')[0];
      if (letter) return letter.charCodeAt(0) - 65; // 'A' -> 0
      var num = parseInt(rawAnswer, 10);
      if (!isNaN(num) && num >= 1 && num <= (optionCount || 26)) return num - 1;
      return 0; // 兜底
    }

    if (qType === 'multi') {
      var letters = rawAnswer.toUpperCase().replace(/[^A-Z]/g, '');
      var result = [];
      for (var i = 0; i < letters.length; i++) {
        result.push(letters.charCodeAt(i) - 65);
      }
      // 如果字母提取为空，尝试按分隔符拆分
      if (result.length === 0) {
        var parts = rawAnswer.split(/[、,，\s]+/).filter(Boolean);
        parts.forEach(function (p) {
          var l = p.toUpperCase().replace(/[^A-Z]/g, '');
          if (l) result.push(l.charCodeAt(0) - 65);
        });
      }
      return result;
    }

    if (qType === 'judge') {
      var a = rawAnswer.trim();
      if (JUDGE_TRUE.indexOf(a) !== -1 || JUDGE_TRUE.indexOf(a.toUpperCase()) !== -1) return true;
      if (JUDGE_FALSE.indexOf(a) !== -1 || JUDGE_FALSE.indexOf(a.toUpperCase()) !== -1) return false;
      return null;
    }

    if (qType === 'fill') {
      // 按逗号/顿号/分号拆分多空答案
      var fillParts = rawAnswer.split(/[,，、；;]/).map(function (s) { return s.trim(); }).filter(Boolean);
      return fillParts.length > 0 ? fillParts : [rawAnswer];
    }

    // short_answer 或未知类型：原样返回
    return rawAnswer;
  }

  // ============================================================
  // 主流程
  // ============================================================

  /**
   * 预处理：HTML实体解码 → 按行分割 → 去首尾空白 → 过滤空行
   */
  function preprocess(text) {
    text = decodeHtmlEntities(text);
    return text
      .split(/\r?\n/)
      .map(function (l) { return l.trim(); })
      .filter(function (l) { return l.length > 0; });
  }

  /**
   * 将文本行切分为题目块。
   * 每个块 = [题目行, 选项行*, 答案行]
   */
  function segmentIntoBlocks(lines) {
    var blocks = [];
    var current = null; // { lines: [...] }

    for (var i = 0; i < lines.length; i++) {
      var line = lines[i];

      // 跳过章节标题
      if (isChapterTitle(line)) continue;

      if (isQuestionStart(line, lines, i)) {
        // 新题目开始 → 保存上一个块
        if (current && current.lines.length > 0) {
          blocks.push(current);
        }
        current = { lines: [line] };
      } else if (current) {
        // 属于当前题目块的后续行
        current.lines.push(line);

        // 遇到答案行 → 块结束
        if (isAnswerLine(line)) {
          blocks.push(current);
          current = null;
        }
      }
      // 既不是题目开始也不属于当前块 → 跳过（如孤立的说明文字）
    }

    // 最后一个没被答案行关闭的块
    if (current && current.lines.length > 0) {
      blocks.push(current);
    }

    return blocks;
  }

  /**
   * 解析单个题目块为题目对象
   */
  function parseBlock(block) {
    var lines = block.lines;
    if (lines.length === 0) return null;

    var questionText = extractQuestionText(lines[0]);

    // 尝试行内答案
    var rawAnswer = null;
    var inlineAnswer = extractInlineAnswer(lines[0]);
    if (inlineAnswer) {
      rawAnswer = inlineAnswer;
      // 从题目文本中去掉答案部分
      questionText = questionText.replace(/答案[：:].*$/, '').trim();
    }

    // 从答案行提取
    if (!rawAnswer) {
      rawAnswer = extractAnswerRaw(lines);
    }

    // 提取选项
    var options = extractOptions(lines);

    // 题型
    var qType = identifyType(questionText, options, rawAnswer);

    // 规范化答案
    var answer = normalizeAnswer(qType, rawAnswer, options.length);

    return {
      type: qType,
      q: questionText,
      opts: options,
      ans: answer
    };
  }

  // ============================================================
  // 公开接口
  // ============================================================

  return {
    parse: function (text, fileName) {
      var lines = preprocess(text);
      var blocks = segmentIntoBlocks(lines);
      var questions = [];
      for (var i = 0; i < blocks.length; i++) {
        var q = parseBlock(blocks[i]);
        if (q) questions.push(q);
      }
      return questions;
    },

    // 暴露内部函数供测试
    _internals: {
      preprocess: preprocess,
      segmentIntoBlocks: segmentIntoBlocks,
      parseBlock: parseBlock,
      isQuestionStart: isQuestionStart,
      isOptionLine: isOptionLine,
      isAnswerLine: isAnswerLine,
      isChapterTitle: isChapterTitle,
      identifyType: identifyType,
      normalizeAnswer: normalizeAnswer
    }
  };
})();
