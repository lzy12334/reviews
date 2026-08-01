var APP = (function() {
  var STORAGE_KEY = 'it_quiz_progress';
  var progress = {};
  var userAnswers = {};
  var submitted = {};
  var currentModuleId = null;
  var currentPage = 'home'; // 'home', 'module', 'day'

  // 自定义弹窗函数
  function showModal(options) {
    var overlay = document.createElement('div');
    overlay.className = 'custom-modal-overlay';
    overlay.onclick = function(e) {
      if (e.target === overlay && options.onCancel) {
        overlay.remove();
        options.onCancel();
      }
    };

    var icon = options.icon || '💡';
    var title = options.title || '提示';
    var text = options.text || '';
    var buttons = options.buttons || [{ text: '确定', type: 'primary', onClick: function() {} }];

    var buttonsHtml = '';
    buttons.forEach(function(btn, idx) {
      buttonsHtml += '<button class="custom-modal-btn ' + (btn.type || 'primary') + '" id="modalBtn' + idx + '">' + btn.text + '</button>';
    });

    overlay.innerHTML = '<div class="custom-modal">'
      + '<div class="custom-modal-icon">' + icon + '</div>'
      + '<div class="custom-modal-title">' + title + '</div>'
      + '<div class="custom-modal-text">' + text + '</div>'
      + '<div class="custom-modal-buttons">' + buttonsHtml + '</div>'
      + '</div>';

    document.body.appendChild(overlay);

    buttons.forEach(function(btn, idx) {
      document.getElementById('modalBtn' + idx).onclick = function() {
        overlay.remove();
        if (btn.onClick) btn.onClick();
      };
    });
  }

  function showAlert(icon, title, text, callback) {
    showModal({
      icon: icon,
      title: title,
      text: text,
      buttons: [{ text: '好的', type: 'primary', onClick: callback || function() {} }]
    });
  }

  function showConfirm(icon, title, text, onConfirm, onCancel) {
    showModal({
      icon: icon,
      title: title,
      text: text,
      buttons: [
        { text: '取消', type: 'secondary', onClick: onCancel || function() {} },
        { text: '确定', type: 'danger', onClick: onConfirm }
      ],
      onCancel: onCancel
    });
  }

  function loadProgress() {
    try { var s = localStorage.getItem(STORAGE_KEY); if (s) progress = JSON.parse(s); } catch(e) { progress = {}; }
  }
  function saveProgress() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(progress)); } catch(e) {}
  }
  function markDone(qid) { progress[qid] = true; saveProgress(); }
  function getStats() {
    var total = 0, done = 0;
    QUIZ_DATA.forEach(function(day) {
      day.questions.forEach(function(q, qi) {
        total++;
        if (progress[day.id + '-' + qi]) done++;
      });
    });
    return { total: total, done: done };
  }

  function goHome() {
    userAnswers = {}; submitted = {};
    dismissWarn();

    if (currentPage === 'day' && currentModuleId) {
      // 从做题页面返回到模块页面
      currentPage = 'module';
      openModule(currentModuleId);
    } else if (currentPage === 'module') {
      // 从模块页面返回到首页
      currentPage = 'home';
      currentModuleId = null;
      document.getElementById('backBtn').style.display = 'none';
      document.getElementById('headerTitle').textContent = 'Reviews';
      document.getElementById('headerSub').textContent = '新一代信息技术 · 练习与复习';
      renderHome();
      window.scrollTo(0, 0);
    } else {
      // 默认返回首页
      currentPage = 'home';
      currentModuleId = null;
      document.getElementById('backBtn').style.display = 'none';
      document.getElementById('headerTitle').textContent = 'Reviews';
      document.getElementById('headerSub').textContent = '新一代信息技术 · 练习与复习';
      renderHome();
      window.scrollTo(0, 0);
    }
  }

  function renderHome() {
    var c = document.getElementById('content');
    var html = '<div class="day-sep">选择科目</div>';
    MODULES.forEach(function(mod) {
      var mTotal = 0, mDone = 0;
      mod.days.forEach(function(day) {
        day.questions.forEach(function(q, qi) {
          mTotal++;
          if (progress[day.id + '-' + qi]) mDone++;
        });
      });
      var mPct = mTotal ? Math.round(mDone / mTotal * 100) : 0;
      var bc = mDone === mTotal && mTotal > 0 ? 'badge-done' : mDone > 0 ? 'badge-partial' : 'badge-new';
      var bt = mDone === mTotal && mTotal > 0 ? '已完成' : mDone > 0 ? mDone + '/' + mTotal : '未开始';

      // 所有模块都支持滑动删除
      html += '<div class="day-card-wrapper" id="wrapper-' + mod.id + '">'
        + '<div class="delete-action" onclick="APP.deleteModule(\'' + mod.id + '\')">删除</div>'
        + '<div class="day-card" onclick="APP.openModule(\'' + mod.id + '\')" ontouchstart="APP.touchStart(event, \'' + mod.id + '\')" ontouchmove="APP.touchMove(event, \'' + mod.id + '\')" ontouchend="APP.touchEnd(event, \'' + mod.id + '\')">'
        + '<div class="left"><div class="date">' + mod.icon + ' ' + mod.name + '</div>'
        + '<div class="info">' + mod.description + ' · ' + mod.days.length + '组练习</div></div>'
        + '<div class="right">'
        + '<span class="badge ' + bc + '">' + bt + '</span><span class="arrow">›</span></div></div>'
        + '</div>';
    });

    // 添加导入按钮
    html += '<div class="day-card" onclick="APP.showUploadPage()" style="border:2px dashed var(--primary)">'
      + '<div class="left"><div class="date">📥 导入题目</div>'
      + '<div class="info">把文件变成练习题</div></div>'
      + '<div class="right"><span class="arrow">›</span></div></div>';

    c.innerHTML = html;
  }

  // 滑动删除相关变量
  var touchStartX = 0;
  var touchCurrentX = 0;
  var isSwiping = false;
  var currentSwipeId = null;

  function touchStart(event, moduleId) {
    touchStartX = event.touches[0].clientX;
    currentSwipeId = moduleId;
    isSwiping = false;
  }

  function touchMove(event, moduleId) {
    if (!currentSwipeId) return;
    touchCurrentX = event.touches[0].clientX;
    var diff = touchStartX - touchCurrentX;

    if (diff > 10) {
      isSwiping = true;
      event.preventDefault();
    }
  }

  function touchEnd(event, moduleId) {
    if (!currentSwipeId) return;
    var diff = touchStartX - touchCurrentX;
    var wrapper = document.getElementById('wrapper-' + moduleId);

    if (diff > 50) {
      // 向左滑动超过50px，显示删除按钮
      wrapper.classList.add('swiped');
    } else {
      wrapper.classList.remove('swiped');
    }

    currentSwipeId = null;
    isSwiping = false;
  }

  function deleteModule(moduleId) {
    var mod = null;
    MODULES.forEach(function(m) { if (m.id === moduleId) mod = m; });
    var name = mod ? mod.name : '这个模块';

    showConfirm('🗑️', '删除模块', '确定要删除"' + name + '"吗？\n删除后无法恢复，包括做题记录。', function() {
      // 从MODULES中删除
      MODULES = MODULES.filter(function(m) { return m.id !== moduleId; });

      // 从userModules中删除
      userModules = userModules.filter(function(m) { return m.id !== moduleId; });
      saveUserModules();

      // 删除相关进度
      Object.keys(progress).forEach(function(key) {
        if (key.startsWith(moduleId)) {
          delete progress[key];
        }
      });
      saveProgress();

      renderHome();
      showAlert('✅', '删除成功', '"' + name + '"已删除');
    });
  }

  function openModule(moduleId) {
    var mod = null;
    MODULES.forEach(function(m) { if (m.id === moduleId) mod = m; });
    if (!mod) return;
    currentModuleId = moduleId;
    currentPage = 'module';
    document.getElementById('backBtn').style.display = 'inline-block';
    document.getElementById('headerTitle').textContent = mod.name;
    document.getElementById('headerSub').textContent = mod.description;
    renderModuleDays(mod);
    window.scrollTo(0, 0);
  }

  function renderModuleDays(mod) {
    var c = document.getElementById('content');
    var mTotal = 0, mDone = 0;
    mod.days.forEach(function(day) {
      day.questions.forEach(function(q, qi) { mTotal++; if (progress[day.id + '-' + qi]) mDone++; });
    });
    var pct = mTotal ? Math.round(mDone / mTotal * 100) : 0;
    var html = '<div class="stats-bar">'
      + '<div class="stats-item"><div class="num">' + mDone + '</div><div class="label">已完成</div></div>'
      + '<div class="stats-item"><div class="num">' + pct + '%</div><div class="label">完成率</div></div>'
      + '</div><div class="progress-bar"><div class="fill" style="width:' + pct + '%"></div></div>';
    var lastDate = '';
    mod.days.forEach(function(day) {
      if (day.date !== lastDate) { html += '<div class="day-sep">' + day.date + '</div>'; lastDate = day.date; }
      var dTotal = day.questions.length, dDone = 0;
      day.questions.forEach(function(q, qi) { if (progress[day.id + '-' + qi]) dDone++; });
      var bc = dDone === dTotal ? 'badge-done' : dDone > 0 ? 'badge-partial' : 'badge-new';
      var bt = dDone === dTotal ? '已完成' : dDone > 0 ? dDone + '/' + dTotal : '未开始';
      html += '<div class="day-card" onclick="APP.openDay(\'' + day.id + '\')"><div class="left"><div class="date">' + day.title
        + '</div><div class="info">' + dTotal + '道题</div></div><div class="right"><span class="badge ' + bc + '">' + bt
        + '</span><span class="arrow">›</span></div></div>';
    });
    html += '<div style="text-align:center;padding:20px 0"><button class="check-btn" style="max-width:300px;margin:0 auto;display:block;background:#757575" onclick="APP.goHome()">返回主菜单</button></div>';
    c.innerHTML = html;
  }

  function openDay(dayId) {
    var day = null;
    MODULES.forEach(function(m) {
      m.days.forEach(function(d) { if (d.id === dayId) day = d; });
    });
    if (!day) return;
    userAnswers = {}; submitted = {};
    dismissWarn();
    currentPage = 'day';
    document.getElementById('backBtn').style.display = 'inline-block';
    document.getElementById('headerTitle').textContent = day.title;
    document.getElementById('headerSub').textContent = day.questions.length + '道题';
    renderDayQuestions(day);
    window.scrollTo(0, 0);
  }

  function renderDayQuestions(day) {
    var c = document.getElementById('content');
    var html = '<div class="q-page">';
    day.questions.forEach(function(q, qi) {
      var qid = day.id + '-' + qi;
      var tagClass = 'tag-' + q.type;
      var tagText = { choice:'单选题', fill:'填空题', judge:'判断题', essay:'简答题', short_answer:'简答题', multi:'多选题' }[q.type] || q.type;
      html += '<div class="q-card" id="q-' + qid + '"><span class="q-type-tag ' + tagClass + '">' + tagText
        + '</span><div class="q-text">' + (qi+1) + '. ' + q.q + '</div>';
      if (q.type === 'choice') html += renderChoice(qid, q);
      else if (q.type === 'multi') html += renderMulti(qid, q);
      else if (q.type === 'fill') html += renderFill(qid, q);
      else if (q.type === 'judge') html += renderJudge(qid, q);
      else if (q.type === 'essay' || q.type === 'short_answer') html += renderEssay(qid, q);
      html += '</div>';
    });
    html += '<div style="text-align:center;padding:20px 0 10px"><button class="check-btn" style="max-width:300px;margin:0 auto;display:block;background:#4CAF50" id="submitBtn-' + day.id + '" onclick="APP.submitDay(\'' + day.id + '\')">提交答案</button></div>';
    html += '<div style="text-align:center;padding:0 0 10px"><button class="check-btn" style="max-width:300px;margin:0 auto;display:none;background:#FF9800" id="retryAllBtn-' + day.id + '" onclick="APP.retryDay(\'' + day.id + '\')">重新做题</button></div>';
    html += '<div style="text-align:center;padding:0 0 40px"><button class="check-btn" style="max-width:300px;margin:0 auto;display:block;background:#757575" onclick="APP.goHome()">返回主菜单</button></div>';
    html += '</div>';
    c.innerHTML = html;
  }

  function renderChoice(qid, q) {
    var html = '<div class="options" id="opts-' + qid + '">';
    q.opts.forEach(function(opt, oi) {
      // 转义HTML特殊字符，防止尖括号被误认为HTML标签
      var safeOpt = opt.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      html += '<div class="opt-btn" id="opt-' + qid + '-' + oi + '" onclick="APP.selectChoice(\'' + qid + '\',' + oi + ')"><span class="opt-label">' + String.fromCharCode(65+oi) + '</span>' + safeOpt + '</div>';
    });
    return html + '</div><div class="feedback" id="fb-' + qid + '"></div>';
  }

  function selectChoice(qid, oi) {
    if (submitted[qid]) return;
    userAnswers[qid] = { type: 'choice', selected: oi };
    var btns = document.getElementById('opts-' + qid).children;
    for (var i = 0; i < btns.length; i++) btns[i].classList.remove('selected');
    btns[oi].classList.add('selected');
  }

  function renderMulti(qid, q) {
    var html = '<div class="options" id="opts-' + qid + '">';
    q.opts.forEach(function(opt, oi) {
      // 转义HTML特殊字符，防止尖括号被误认为HTML标签
      var safeOpt = opt.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      html += '<div class="opt-btn" id="mopt-' + qid + '-' + oi + '" onclick="APP.toggleMulti(\'' + qid + '\',' + oi + ')"><span class="opt-label">' + String.fromCharCode(65+oi) + '</span>' + safeOpt + '</div>';
    });
    return html + '</div><div class="feedback" id="fb-' + qid + '"></div>';
  }

  function toggleMulti(qid, idx) {
    if (submitted[qid]) return;
    if (!userAnswers[qid]) userAnswers[qid] = { type: 'multi', selected: {} };
    userAnswers[qid].selected[idx] = !userAnswers[qid].selected[idx];
    var el = document.getElementById('mopt-' + qid + '-' + idx);
    if (userAnswers[qid].selected[idx]) el.classList.add('selected'); else el.classList.remove('selected');
  }

  function renderFill(qid, q) {
    var html = '<div class="fill-inputs" id="fills-' + qid + '">';
    q.ans.forEach(function(a, ai) { html += '<input class="fill-input" id="fi-' + qid + '-' + ai + '" placeholder="第' + (ai+1) + '个空">'; });
    return html + '</div><div class="feedback" id="fb-' + qid + '"></div>';
  }

  function renderJudge(qid) {
    return '<div class="judge-btns" id="jbtns-' + qid + '">'
      + '<div class="judge-btn" id="jbtn-' + qid + '-true" onclick="APP.selectJudge(\'' + qid + '\',true)">✓ 正确</div>'
      + '<div class="judge-btn" id="jbtn-' + qid + '-false" onclick="APP.selectJudge(\'' + qid + '\',false)">✗ 错误</div>'
      + '</div><div class="feedback" id="fb-' + qid + '"></div>';
  }

  function selectJudge(qid, val) {
    if (submitted[qid]) return;
    userAnswers[qid] = { type: 'judge', selected: val };
    var trueBtn = document.getElementById('jbtn-' + qid + '-true');
    var falseBtn = document.getElementById('jbtn-' + qid + '-false');
    trueBtn.classList.remove('selected');
    falseBtn.classList.remove('selected');
    trueBtn.style.borderColor = '';
    trueBtn.style.background = '';
    falseBtn.style.borderColor = '';
    falseBtn.style.background = '';
    var el = val ? trueBtn : falseBtn;
    el.classList.add('selected');
    el.style.borderColor = '#1976D2';
    el.style.background = '#E3F2FD';
  }

  function renderEssay(qid, q) {
    return '<button class="essay-btn" id="essayBtn-' + qid + '" onclick="APP.showEssay(\'' + qid + '\')">显示参考答案</button>'
      + '<div class="essay-answer" id="ea-' + qid + '">' + q.ans + '</div>';
  }

  function showEssay(qid) {
    var el = document.getElementById('ea-' + qid);
    el.classList.toggle('show');
    var btn = document.getElementById('essayBtn-' + qid);
    if (el.classList.contains('show')) { btn.textContent = '隐藏参考答案'; markDone(qid); }
    else btn.textContent = '显示参考答案';
  }

  // === Submit ===
  function submitDay(dayId) {
    var day = null;
    MODULES.forEach(function(m) { m.days.forEach(function(d) { if (d.id === dayId) day = d; }); });
    if (!day) return;

    var unanswered = 0;
    day.questions.forEach(function(q, qi) {
      var qid = day.id + '-' + qi;
      if (q.type === 'essay') return;
      if (q.type === 'fill') {
        var hasEmpty = false;
        q.ans.forEach(function(a, ai) {
          var input = document.getElementById('fi-' + qid + '-' + ai);
          if (!input || !input.value.trim()) hasEmpty = true;
        });
        if (hasEmpty) unanswered++;
      } else if (!userAnswers[qid]) unanswered++;
    });

    dismissConfirm();
    var overlay = document.createElement('div');
    overlay.id = 'confirm-overlay';
    overlay.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,0.5);z-index:998;display:flex;align-items:center;justify-content:center;';
    var box = document.createElement('div');
    box.style.cssText = 'background:#fff;border-radius:16px;padding:28px 24px;text-align:center;max-width:320px;width:90%;box-shadow:0 8px 32px rgba(0,0,0,0.2);';
    var msg = unanswered > 0 ? '还有 <b>' + unanswered + '</b> 道题未作答' : '确认提交答案？';
    box.innerHTML = '<div style="font-size:18px;font-weight:700;margin-bottom:12px">📋 提交确认</div>'
      + '<div style="font-size:15px;color:#555;margin-bottom:24px">' + msg + '</div>'
      + '<div style="display:flex;gap:12px;justify-content:center">'
      + '<button onclick="APP.confirmSubmit(\'' + dayId + '\')" style="background:#4CAF50;color:#fff;border:none;border-radius:10px;padding:12px 32px;font-size:15px;font-weight:600;cursor:pointer;flex:1">确认提交</button>'
      + '<button onclick="APP.dismissConfirm()" style="background:#f5f5f5;color:#666;border:none;border-radius:10px;padding:12px 32px;font-size:15px;cursor:pointer;flex:1">取消</button>'
      + '</div>';
    overlay.appendChild(box);
    document.body.appendChild(overlay);
  }

  function confirmSubmit(dayId) {
    dismissConfirm();
    doSubmit(dayId);
  }

  function dismissConfirm() {
    var o = document.getElementById('confirm-overlay');
    if (o) o.remove();
  }

  function doSubmit(dayId) {
    var day = null;
    MODULES.forEach(function(m) { m.days.forEach(function(d) { if (d.id === dayId) day = d; }); });
    if (!day) return;
    submitted[dayId] = true;
    var correct = 0, total = 0;
    day.questions.forEach(function(q, qi) {
      var qid = day.id + '-' + qi;
      if (q.type === 'essay') {
        var el = document.getElementById('ea-' + qid);
        if (el && !el.classList.contains('show')) { el.classList.add('show'); document.getElementById('essayBtn-' + qid).textContent = '隐藏参考答案'; }
        markDone(qid); return;
      }
      total++; submitted[qid] = true; var isCorrect = false;
      if (q.type === 'choice') {
        var ua = userAnswers[qid];
        if (ua) {
          var btns = document.getElementById('opts-' + qid).children;
          for (var i = 0; i < btns.length; i++) { btns[i].classList.add('disabled'); if (i === q.ans) btns[i].classList.add('correct'); if (i === ua.selected && ua.selected !== q.ans) btns[i].classList.add('wrong'); }
          isCorrect = ua.selected === q.ans;
        }
      } else if (q.type === 'multi') {
        var ua = userAnswers[qid];
        if (ua) {
          var sel = []; for (var k in ua.selected) { if (ua.selected[k]) sel.push(parseInt(k)); } sel.sort();
          var cs = q.ans.slice().sort();
          isCorrect = sel.length === cs.length && sel.every(function(v,i) { return v === cs[i]; });
          var btns = document.getElementById('opts-' + qid).children;
          for (var i = 0; i < btns.length; i++) { btns[i].classList.add('disabled'); if (q.ans.indexOf(i) >= 0) btns[i].classList.add('correct'); }
        }
      } else if (q.type === 'fill') {
        isCorrect = true;
        q.ans.forEach(function(a, ai) {
          var input = document.getElementById('fi-' + qid + '-' + ai);
          if (input.value.trim() === a) { input.classList.add('input-correct'); }
          else { input.classList.add('input-wrong'); isCorrect = false; input.value = '✓ ' + a; }
          input.readOnly = true;
        });
      } else if (q.type === 'judge') {
        var ua = userAnswers[qid];
        if (ua) {
          isCorrect = ua.selected === q.ans;
          var btns = document.getElementById('jbtns-' + qid).children;
          btns[0].classList.add('disabled'); btns[1].classList.add('disabled');
          // 显示正确答案
          if (q.ans) {
            btns[0].classList.add('j-correct'); // 正确答案是"正确"
          } else {
            btns[1].classList.add('j-correct'); // 正确答案是"错误"
          }
          // 如果用户选错了，标记用户的选择为错误
          if (ua.selected !== q.ans) {
            if (ua.selected) {
              btns[0].classList.add('j-wrong-custom'); // 用户选了"正确"但答案是"错误"
            } else {
              btns[1].classList.add('j-wrong-custom'); // 用户选了"错误"但答案是"正确"
            }
          }
        }
      }
      var fb = document.getElementById('fb-' + qid);
      if (isCorrect) { fb.className = 'feedback show correct'; fb.textContent = '✓ 回答正确！'; correct++; markDone(qid); }
      else {
        fb.className = 'feedback show wrong';
        if (q.type === 'choice') fb.textContent = '✗ 正确答案是 ' + String.fromCharCode(65 + q.ans);
        else if (q.type === 'multi') fb.textContent = '✗ 正确答案是 ' + q.ans.map(function(i) { return String.fromCharCode(65+i); }).join('、');
        else if (q.type === 'judge') fb.textContent = q.ans ? '✗ 正确答案是 ✓ 正确' : '✗ 正确答案是 ✗ 错误';
        else fb.textContent = '✗ 回答错误，已显示正确答案';
      }
    });

    var pct = total > 0 ? Math.round(correct / total * 100) : 0;
    var wrong = total - correct, essayCount = day.questions.length - total;
    var scoreColor = pct >= 80 ? '#4CAF50' : pct >= 60 ? '#FF9800' : '#F44336';
    var emoji = pct >= 80 ? '🎉' : pct >= 60 ? '👍' : '💪';
    var comment = pct >= 80 ? '非常棒！继续加油！' : pct >= 60 ? '还不错，再接再厉！' : '还需努力，多练习！';
    var resultCard = '<div class="result-card" style="background:#fff;border-radius:16px;padding:24px;margin:0 0 16px;box-shadow:0 4px 16px rgba(0,0,0,0.12);text-align:center">'
      + '<div style="font-size:48px;margin-bottom:8px">' + emoji + '</div>'
      + '<div style="font-size:36px;font-weight:800;color:' + scoreColor + ';margin-bottom:4px">' + correct + ' / ' + total + '</div>'
      + '<div style="font-size:14px;color:#757575;margin-bottom:16px">正确率 ' + pct + '%</div>'
      + '<div style="background:#f5f5f5;border-radius:12px;padding:12px;display:flex;justify-content:space-around;margin-bottom:16px">'
      + '<div><div style="font-size:20px;font-weight:700;color:#4CAF50">' + correct + '</div><div style="font-size:12px;color:#999">正确</div></div>'
      + '<div style="width:1px;background:#e0e0e0"></div>'
      + '<div><div style="font-size:20px;font-weight:700;color:#F44336">' + wrong + '</div><div style="font-size:12px;color:#999">错误</div></div>'
      + (essayCount > 0 ? '<div style="width:1px;background:#e0e0e0"></div><div><div style="font-size:20px;font-weight:700;color:#FF9800">' + essayCount + '</div><div style="font-size:12px;color:#999">简答</div></div>' : '')
      + '</div><div style="color:' + scoreColor + ';font-weight:600;font-size:15px">' + comment + '</div></div>';
    document.querySelector('.q-page').insertAdjacentHTML('afterbegin', resultCard);
    document.getElementById('submitBtn-' + dayId).style.display = 'none';
    document.getElementById('retryAllBtn-' + dayId).style.display = 'block';
    window.scrollTo(0, 0);
  }

  function dismissWarn() { var w = document.getElementById('warn-banner'); if (w) w.remove(); }
  function forceSubmit(dayId) {
    dismissWarn();
    var highlighted = document.querySelectorAll('.warn-highlight');
    for (var h = 0; h < highlighted.length; h++) highlighted[h].classList.remove('warn-highlight');
    doSubmit(dayId);
  }

  function retryDay(dayId) {
    var day = null;
    MODULES.forEach(function(m) { m.days.forEach(function(d) { if (d.id === dayId) day = d; }); });
    if (!day) return;
    day.questions.forEach(function(q, qi) { var qid = day.id + '-' + qi; delete progress[qid]; delete userAnswers[qid]; });
    saveProgress();
    openDay(dayId);
  }

  function toggleDark() {
    document.body.classList.toggle('dark');
    document.getElementById('themeBtn').textContent = document.body.classList.contains('dark') ? '☀' : '🌙';
  }

  // ====== 文件上传和解析功能 ======
  var USER_MODULES_KEY = 'it_quiz_user_modules';
  var userModules = [];

  function loadUserModules() {
    try { var s = localStorage.getItem(USER_MODULES_KEY); if (s) userModules = JSON.parse(s); } catch(e) { userModules = []; }
  }

  function saveUserModules() {
    try { localStorage.setItem(USER_MODULES_KEY, JSON.stringify(userModules)); } catch(e) {}
  }

  function showUploadPage() {
    document.getElementById('backBtn').style.display = 'inline-block';
    document.getElementById('headerTitle').textContent = '导入题目';
    document.getElementById('headerSub').textContent = '把文件变成练习题';
    var c = document.getElementById('content');
    var sampleText = '━━━━━━━━━━━━━━━━━━━━\n【格式要求 — 逐条对照，缺一不可】\n━━━━━━━━━━━━━━━━━━━━\n1. 题目以数字编号开头：1.  2.  3. （不要用 1 或 1)）\n2. 选择题每个选项独占一行：A.xxx（换行）B.xxx（换行）C.xxx\n3. 答案独占一行，以"答案："开头（注意是中文冒号）\n4. 单选题末尾必须标注：（选择最佳答案。）\n5. 多选题末尾必须标注：（选择两项。）或（选择多项。）\n6. 判断题题目必须以"判断题："开头！\n7. 填空题空位用______（6个下划线）\n8. 每道题之间空一行（更好读，不空也行）\n9. 章节标题用 # 开头，如：# 模块1\n10. 选项字母从A到Z都支持（不止A-E）\n\n━━━━━━━━━━━━━━━━━━━━\n【标准示例 — 可直接复制给AI】\n━━━━━━━━━━━━━━━━━━━━\n\n# 模块1：云计算基础\n\n1.以下哪项是AWS的责任？（选择最佳答案。）\nA.配置第三方应用\nB.维护物理硬件\nC.安全访问数据\nD.管理自定义AMI\n答案：B\n\n2.以下哪些是云内部安全性示例？（选择两项。）\nA.符合安全标准\nB.物理设施安全\nC.安全组配置\nD.数据加密\nE.保护全球基础设施\n答案：CD\n\n3.判断题：通过AWS Organizations可整合多个账户。\n答案：正确\n\n4.物联网的特征可概括为______、______和______。\n答案：全面感知，可靠传输，智能处理\n\n5.大数据的4V特点是什么？\n答案：大量、高速、多样、低价值密度\n\n6.判断题：容器包含整个操作系统。\n答案：错误';
    var html = '<div class="upload-page">'
      + '<div class="upload-area" id="uploadArea">'
      + '<div class="upload-icon">📁</div>'
      + '<div class="upload-text">点这里选文件（可多选）</div>'
      + '<div class="upload-hint">支持 .txt .docx .xlsx · 一次可导入多个文件，自动分成多个模块</div>'
      + '<input type="file" id="fileInput" accept=".txt,.docx,.xlsx" multiple style="display:none">'
      + '</div>'
      + '<div class="upload-tips">'
      + '<div class="tips-title">📖 使用教程：</div>'
      + '<div class="tips-content">'
      + '<p style="margin-bottom:10px;"><strong>第1步：</strong>点击下方"📋 复制示例"按钮，复制示例题库格式</p>'
      + '<p style="margin-bottom:10px;"><strong>第2步：</strong>打开豆包/DeepSeek等AI工具，将示例格式粘贴进去</p>'
      + '<p style="margin-bottom:10px;"><strong>第3步：</strong>把你要上传的文件内容发给AI，让它按照示例格式进行修改</p>'
      + '<p style="margin-bottom:10px;"><strong>第4步：</strong>把AI改好的内容复制到你的文件里</p>'
      + '<p><strong>第5步：</strong>回到这里，点击上方"📁"上传文件即可</p>'
      + '</div></div>'
      + '<div class="upload-tips">'
      + '<div class="tips-title">📋 示例题库格式（长按复制）：</div>'
      + '<div class="tips-content">'
      + '<textarea id="sampleText" class="format-example" readonly style="width:100%;min-height:200px;font-size:13px;line-height:1.5;padding:10px;border:1px solid #ddd;border-radius:8px;background:var(--bg-secondary,#f5f5f5);color:var(--text,#333);resize:vertical;">'
      + sampleText
      + '</textarea>'
      + '<button class="check-btn" style="background:#4CAF50;margin-top:10px;width:100%" onclick="APP.copySample()">📋 复制示例</button>'
      + '</div></div>'
      + '<div id="userModulesList"></div>'
      + '</div>';
    c.innerHTML = html;

    // 绑定事件
    var uploadArea = document.getElementById('uploadArea');
    var fileInput = document.getElementById('fileInput');

    uploadArea.onclick = function() { fileInput.click(); };
    fileInput.onchange = function(e) {
      if (e.target.files.length > 0) {
        if (e.target.files.length === 1) {
          handleFile(e.target.files[0]);
        } else {
          handleMultipleFiles(e.target.files);
        }
        e.target.value = ''; // 清空input，允许再次选择同一文件
      }
    };

    // 拖拽支持
    uploadArea.ondragover = function(e) { e.preventDefault(); uploadArea.classList.add('dragover'); };
    uploadArea.ondragleave = function() { uploadArea.classList.remove('dragover'); };
    uploadArea.ondrop = function(e) {
      e.preventDefault();
      uploadArea.classList.remove('dragover');
      if (e.dataTransfer.files.length === 1) {
        handleFile(e.dataTransfer.files[0]);
      } else if (e.dataTransfer.files.length > 1) {
        handleMultipleFiles(e.dataTransfer.files);
      }
    };

    renderUserModulesList();
  }

  function renderUserModulesList() {
    var el = document.getElementById('userModulesList');
    if (!el || userModules.length === 0) return;
    var html = '<div class="day-sep">已导入的模块</div>';
    userModules.forEach(function(mod, idx) {
      var questionCount = mod.days && mod.days[0] && mod.days[0].questions ? mod.days[0].questions.length : 0;
      html += '<div class="day-card">'
        + '<div class="left"><div class="date">📄 ' + mod.name + '</div>'
        + '<div class="info">' + questionCount + '道题</div></div>'
        + '<div class="right">'
        + '<button class="delete-btn" onclick="APP.deleteUserModule(' + idx + ')">删除</button>'
        + '</div></div>';
    });
    el.innerHTML = html;
  }

  function deleteUserModule(idx) {
    var mod = userModules[idx];
    var name = mod ? mod.name : '这个模块';
    showConfirm('🗑️', '删除模块', '确定要删除"' + name + '"吗？\n删除后无法恢复。', function() {
      var moduleId = mod.id;

      // 从 userModules 中删除
      userModules.splice(idx, 1);
      saveUserModules();

      // 从 MODULES 中删除
      MODULES = MODULES.filter(function(m) { return m.id !== moduleId; });

      // 删除相关进度
      Object.keys(progress).forEach(function(key) {
        if (key.startsWith(moduleId)) {
          delete progress[key];
        }
      });
      saveProgress();

      renderUserModulesList();
      showAlert('✅', '删除成功', '"' + name + '"已删除');
    });
  }

  function copySample() {
    var textarea = document.getElementById('sampleText');
    if (!textarea) return;
    textarea.select();
    textarea.setSelectionRange(0, 99999);
    try {
      document.execCommand('copy');
      showAlert('📋', '复制成功', '已复制到剪贴板！\n\n请粘贴到记事本中保存为 .txt 文件');
    } catch (e) {
      // 尝试使用新的 Clipboard API
      if (navigator.clipboard) {
        navigator.clipboard.writeText(textarea.value).then(function() {
          showAlert('📋', '复制成功', '已复制到剪贴板！\n\n请粘贴到记事本中保存为 .txt 文件');
        }).catch(function() {
          showAlert('❌', '复制失败', '请手动长按选择复制');
        });
      } else {
        showAlert('❌', '复制失败', '请手动长按选择复制');
      }
    }
  }

  function handleFile(file) {
    if (!file) return;
    var ext = file.name.split('.').pop().toLowerCase();
    var reader = new FileReader();

    console.log('开始读取文件:', file.name, '大小:', file.size, '字节');

    if (ext === 'txt') {
      reader.onload = function(e) {
        var content = e.target.result;
        console.log('TXT文件读取完成，内容长度:', content.length);
        console.log('前500字符预览:', content.substring(0, 500));
        parseTextContent(content, file.name);
      };
      reader.onerror = function(e) {
        console.error('TXT文件读取错误:', e);
        showAlert('❌', '读取失败', '文件读取出错，请重试');
      };
      // 尝试多种编码读取
      reader.readAsText(file, 'UTF-8');
    } else if (ext === 'docx') {
      reader.onload = function(e) {
        if (typeof mammoth === 'undefined') {
          showAlert('❌', '加载失败', 'Word解析库加载失败，试试重新打开app');
          return;
        }
        console.log('DOCX文件开始解析...');
        mammoth.extractRawText({arrayBuffer: e.target.result})
          .then(function(result) {
            console.log('DOCX解析完成，内容长度:', result.value.length);
            console.log('前500字符预览:', result.value.substring(0, 500));
            parseTextContent(result.value, file.name);
          })
          .catch(function(err) {
            console.error('DOCX解析错误:', err);
            showAlert('❌', '读取失败', 'Word文件读取失败，换个文件试试');
          });
      };
      reader.onerror = function(e) {
        console.error('DOCX文件读取错误:', e);
        showAlert('❌', '读取失败', '文件读取出错，请重试');
      };
      reader.readAsArrayBuffer(file);
    } else if (ext === 'xlsx') {
      reader.onload = function(e) {
        try {
          if (typeof XLSX === 'undefined') {
            showAlert('❌', '加载失败', 'Excel解析库加载失败，试试重新打开app');
            return;
          }
          console.log('XLSX文件开始解析...');
          var workbook = XLSX.read(e.target.result, {type: 'array'});
          var text = '';
          workbook.SheetNames.forEach(function(name) {
            var sheet = workbook.Sheets[name];
            var sheetText = XLSX.utils.sheet_to_csv(sheet);
            console.log('工作表 "' + name + '" 内容长度:', sheetText.length);
            text += sheetText + '\n';
          });
          console.log('XLSX解析完成，总内容长度:', text.length);
          console.log('前500字符预览:', text.substring(0, 500));
          parseTextContent(text, file.name);
        } catch(err) {
          console.error('XLSX解析错误:', err);
          showAlert('❌', '读取失败', 'Excel文件读取失败，换个文件试试');
        }
      };
      reader.onerror = function(e) {
        console.error('XLSX文件读取错误:', e);
        showAlert('❌', '读取失败', '文件读取出错，请重试');
      };
      reader.readAsArrayBuffer(file);
    } else {
      showAlert('❌', '格式不支持', '只支持 .txt .docx .xlsx 这几种格式');
    }
  }

  function parseTextContent(text, fileName) {
    console.log('=== 开始解析文件 ===');
    console.log('文件名:', fileName);
    console.log('原始内容长度:', text.length);
    console.log('原始内容行数:', text.split('\n').length);

    // 清除之前的临时数据
    window._tempQuestions = null;

    // 使用智能解析器
    console.log('--- 使用智能解析器 ---');
    var questions = SmartParser.parse(text, fileName);
    console.log('智能解析完成');
    console.log('识别到题目:', questions.length);

    if (questions.length === 0) {
      console.warn('未识别到任何题目，可能原因：');
      console.warn('1. 文件格式不符合规范');
      console.warn('2. 题目编号格式不支持');
      console.warn('3. 文件内容被截断');
      showAlert('❌', '没找到题目', '检查一下文件格式是否正确，或查看控制台日志');
      return;
    }

    console.log('=== 解析成功 ===');
    console.log('共识别到', questions.length, '道题目');
    questions.forEach(function(q, idx) {
      console.log('题目' + (idx+1) + ':', q.type, '-', q.q ? q.q.substring(0, 50) + '...' : '无内容');
    });

    // 显示识别结果让用户确认
    showEditPage(questions, fileName);
  }
  function showEditPage(questions, fileName) {
    document.getElementById('backBtn').style.display = 'inline-block';
    document.getElementById('headerTitle').textContent = '确认题目';
    document.getElementById('headerSub').textContent = '找到 ' + questions.length + ' 道题';
    var c = document.getElementById('content');
    var moduleName = fileName.replace(/\.\w+$/, '');

    var html = '<div class="edit-page">'
      + '<div class="edit-section">'
      + '<label class="edit-label">起个名字：</label>'
      + '<input class="edit-input" id="moduleName" value="' + moduleName + '">'
      + '</div>'
      + '<div class="edit-section">'
      + '<label class="edit-label">找到的题目：</label>'
      + '<div class="questions-preview">';

    questions.forEach(function(q, idx) {
      var typeTag = {choice:'单选', multi:'多选', fill:'填空', judge:'判断', essay:'简答', short_answer:'简答'}[q.type] || q.type;
      // 转义HTML特殊字符
      var safeQ = q.q.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      html += '<div class="preview-item">'
        + '<span class="preview-tag tag-' + q.type + '">' + typeTag + '</span>'
        + '<span class="preview-text">' + (idx + 1) + '. ' + safeQ.substring(0, 50) + (safeQ.length > 50 ? '...' : '') + '</span>'
        + '</div>';
    });

    html += '</div></div>'
      + '<div class="edit-buttons">'
      + '<button class="check-btn" onclick="APP.saveUserModule()">保存</button>'
      + '<button class="check-btn" style="background:#757575;margin-top:10px" onclick="APP.showUploadPage()">返回</button>'
      + '</div></div>';

    c.innerHTML = html;
    window._tempQuestions = questions;
  }

  function saveUserModule() {
    var name = document.getElementById('moduleName').value.trim();
    if (!name) {
      showAlert('📝', '起个名字', '请输入模块名称');
      return;
    }
    if (!window._tempQuestions || window._tempQuestions.length === 0) {
      showAlert('❌', '没有题目', '请先导入题目文件');
      return;
    }

    // 检查是否已有同名模块
    var existingModule = userModules.find(function(m) { return m.name === name; });
    if (existingModule) {
      // 覆盖已有的模块
      existingModule.description = '用户导入 · ' + window._tempQuestions.length + '道题';
      existingModule.days = [{
        id: existingModule.id + '-all',
        date: '导入题目',
        title: name,
        questions: window._tempQuestions
      }];

      // 同时更新MODULES中的模块
      var modIndex = MODULES.findIndex(function(m) { return m.id === existingModule.id; });
      if (modIndex !== -1) {
        MODULES[modIndex] = existingModule;
      }

      saveUserModules();

      showAlert('🎉', '更新成功', '"' + name + '"已更新，共' + window._tempQuestions.length + '道题', function() {
        window._tempQuestions = null;
        goHome();
      });
    } else {
      // 创建新模块
      var newModule = {
        id: 'user-' + Date.now(),
        name: name,
        icon: '📝',
        description: '用户导入 · ' + window._tempQuestions.length + '道题',
        days: [{
          id: 'user-' + Date.now() + '-all',
          date: '导入题目',
          title: name,
          questions: window._tempQuestions
        }]
      };

      userModules.push(newModule);
      saveUserModules();

      // 同时添加到MODULES中
      MODULES.push(newModule);

      showAlert('🎉', '保存成功', '"' + name + '"已保存，共' + window._tempQuestions.length + '道题', function() {
        window._tempQuestions = null;
        goHome();
      });
    }
  }

  // ====== 多文件批量导入功能 ======

  // 通用：解析单个文件，返回 Promise
  function parseFileAsync(file) {
    return new Promise(function(resolve) {
      var ext = file.name.split('.').pop().toLowerCase();
      var reader = new FileReader();

      console.log('[批量] 开始读取文件:', file.name, '大小:', file.size, '字节');

      if (ext === 'txt') {
        reader.onload = function(e) {
          var content = e.target.result;
          var questions = runParser(content, file.name);
          resolve({ questions: questions, fileName: file.name });
        };
        reader.onerror = function() {
          resolve({ questions: [], fileName: file.name, error: '读取失败' });
        };
        reader.readAsText(file, 'UTF-8');
      } else if (ext === 'docx') {
        reader.onload = function(e) {
          if (typeof mammoth === 'undefined') {
            resolve({ questions: [], fileName: file.name, error: 'Word解析库未加载' });
            return;
          }
          mammoth.extractRawText({arrayBuffer: e.target.result})
            .then(function(result) {
              var questions = runParser(result.value, file.name);
              resolve({ questions: questions, fileName: file.name });
            })
            .catch(function(err) {
              resolve({ questions: [], fileName: file.name, error: 'Word解析失败' });
            });
        };
        reader.onerror = function() {
          resolve({ questions: [], fileName: file.name, error: '读取失败' });
        };
        reader.readAsArrayBuffer(file);
      } else if (ext === 'xlsx') {
        reader.onload = function(e) {
          try {
            if (typeof XLSX === 'undefined') {
              resolve({ questions: [], fileName: file.name, error: 'Excel解析库未加载' });
              return;
            }
            var workbook = XLSX.read(e.target.result, {type: 'array'});
            var text = '';
            workbook.SheetNames.forEach(function(name) {
              var sheet = workbook.Sheets[name];
              text += XLSX.utils.sheet_to_csv(sheet) + '\n';
            });
            var questions = runParser(text, file.name);
            resolve({ questions: questions, fileName: file.name });
          } catch(err) {
            resolve({ questions: [], fileName: file.name, error: 'Excel解析失败' });
          }
        };
        reader.onerror = function() {
          resolve({ questions: [], fileName: file.name, error: '读取失败' });
        };
        reader.readAsArrayBuffer(file);
      } else {
        resolve({ questions: [], fileName: file.name, error: '不支持的格式' });
      }
    });
  }

  // 纯解析逻辑，不操作 UI
  function runParser(text, fileName) {
    console.log('[批量] 解析文件:', fileName, '内容长度:', text.length);
    var questions = SmartParser.parse(text, fileName);
    console.log('[批量] 识别到题目:', questions.length);
    return questions;
  }

  // 批量处理多文件
  function handleMultipleFiles(files) {
    var fileList = Array.prototype.slice.call(files);
    var total = fileList.length;
    var results = [];
    var skipped = [];
    var totalQuestions = 0;

    // 显示加载提示
    document.getElementById('headerTitle').textContent = '导入中...';
    document.getElementById('headerSub').textContent = '正在解析 ' + total + ' 个文件';

    var c = document.getElementById('content');
    c.innerHTML = '<div class="upload-page" style="text-align:center;padding:40px 20px;">'
      + '<div style="font-size:48px;margin-bottom:20px;">⏳</div>'
      + '<div style="font-size:18px;font-weight:bold;margin-bottom:10px;">正在解析文件...</div>'
      + '<div id="batchProgress" style="font-size:14px;color:#666;margin-bottom:20px;">0 / ' + total + '</div>'
      + '<div id="batchFileList" style="text-align:left;max-height:300px;overflow-y:auto;font-size:13px;"></div>'
      + '</div>';

    var progressEl = document.getElementById('batchProgress');
    var fileListEl = document.getElementById('batchFileList');

    // 逐个解析文件
    function processNext(index) {
      if (index >= total) {
        // 全部完成
        finishBatch();
        return;
      }

      var file = fileList[index];
      progressEl.textContent = (index + 1) + ' / ' + total;

      parseFileAsync(file).then(function(result) {
        if (result.questions.length > 0) {
          results.push(result);
          totalQuestions += result.questions.length;
          fileListEl.innerHTML += '<div style="color:#4CAF50;padding:4px 0;">✅ ' + file.name + ' — ' + result.questions.length + ' 道题</div>';
        } else {
          skipped.push(file);
          var errMsg = result.error || '未识别到题目';
          fileListEl.innerHTML += '<div style="color:#FF9800;padding:4px 0;">⚠️ ' + file.name + ' — ' + errMsg + '</div>';
        }
        processNext(index + 1);
      });
    }

    function finishBatch() {
      console.log('[批量] 全部完成，成功:', results.length, '跳过:', skipped.length, '总题数:', totalQuestions);

      if (results.length === 0) {
        showAlert('❌', '导入失败', '所有文件都没识别到题目，请检查文件格式', function() {
          showUploadPage();
        });
        return;
      }

      // 进度更新
      progressEl.textContent = '完成！共识别 ' + totalQuestions + ' 道题';
      document.getElementById('headerTitle').textContent = '保存模块';
      document.getElementById('headerSub').textContent = results.length + ' 个模块 · ' + totalQuestions + ' 道题';

      // 显示汇总 + 确认按钮
      var summaryHtml = '<div class="upload-page" style="text-align:center;padding:20px;">'
        + '<div style="font-size:48px;margin-bottom:15px;">🎉</div>'
        + '<div style="font-size:18px;font-weight:bold;margin-bottom:8px;">解析完成</div>'
        + '<div style="font-size:14px;color:#666;margin-bottom:20px;">' + results.length + ' 个文件, ' + totalQuestions + ' 道题</div>'
        + '<div style="text-align:left;max-height:250px;overflow-y:auto;background:var(--bg-secondary,#f5f5f5);border-radius:10px;padding:12px;margin-bottom:20px;font-size:13px;">';

      results.forEach(function(r, i) {
        var modName = r.fileName.replace(/\.\w+$/, '');
        summaryHtml += '<div style="padding:6px 0;border-bottom:1px solid #eee;">'
          + '<strong>#' + (i + 1) + '</strong> 📄 ' + modName
          + ' <span style="color:#4CAF50;">' + r.questions.length + '题</span></div>';
      });

      if (skipped.length > 0) {
        summaryHtml += '<div style="margin-top:10px;color:#FF9800;font-size:12px;">⚠️ 跳过 ' + skipped.length + ' 个文件（格式不符）';
        skipped.forEach(function(f) {
          summaryHtml += '<br>  ┗ ' + f.name;
        });
        summaryHtml += '</div>';
      }

      summaryHtml += '</div>'
        + '<button class="check-btn" id="batchSaveBtn" style="width:100%;font-size:16px;padding:14px;">💾 一键保存 ' + results.length + ' 个模块</button>'
        + '<button class="check-btn" style="background:#757575;width:100%;margin-top:10px;" onclick="APP.showUploadPage()">🔙 取消返回</button>'
        + '</div>';

      c.innerHTML = summaryHtml;

      document.getElementById('batchSaveBtn').onclick = function() {
        autoSaveModules(results);
      };
    }

    processNext(0);
  }

  // 批量自动保存
  function autoSaveModules(results) {
    var savedCount = 0;
    var overwrittenCount = 0;
    var now = Date.now();

    results.forEach(function(r) {
      var moduleName = r.fileName.replace(/\.\w+$/, '');
      var questions = r.questions;

      // 检查同名模块
      var existingModule = userModules.find(function(m) { return m.name === moduleName; });
      if (existingModule) {
        // 覆盖
        existingModule.description = '用户导入 · ' + questions.length + '道题';
        existingModule.days = [{
          id: existingModule.id + '-all',
          date: '导入题目',
          title: moduleName,
          questions: questions
        }];
        var modIdx = MODULES.findIndex(function(m) { return m.id === existingModule.id; });
        if (modIdx !== -1) { MODULES[modIdx] = existingModule; }
        overwrittenCount++;
      } else {
        // 新建
        var newModule = {
          id: 'user-' + (now++),
          name: moduleName,
          icon: '📝',
          description: '用户导入 · ' + questions.length + '道题',
          days: [{
            id: 'user-' + now + '-all',
            date: '导入题目',
            title: moduleName,
            questions: questions
          }]
        };
        userModules.push(newModule);
        MODULES.push(newModule);
        savedCount++;
      }
    });

    saveUserModules();

    var msg = '成功导入 ' + savedCount + ' 个模块';
    if (overwrittenCount > 0) {
      msg += '，覆盖 ' + overwrittenCount + ' 个已有模块';
    }
    msg += '\n共 ' + (function() {
      var total = 0;
      results.forEach(function(r) { total += r.questions.length; });
      return total;
    })() + ' 道题';

    showAlert('🎉', '导入完成', msg, function() {
      goHome();
    });
  }

  function init() {
    loadProgress();
    loadUserModules();
    // 将用户模块添加到MODULES
    userModules.forEach(function(mod) {
      if (!MODULES.find(function(m) { return m.id === mod.id; })) {
        MODULES.push(mod);
      }
    });
    renderHome();
  }

  return {
    init: init, goHome: goHome, openModule: openModule, openDay: openDay,
    selectChoice: selectChoice, toggleMulti: toggleMulti,
    selectJudge: selectJudge, showEssay: showEssay,
    submitDay: submitDay, confirmSubmit: confirmSubmit, dismissConfirm: dismissConfirm,
    forceSubmit: forceSubmit, dismissWarn: dismissWarn,
    retryDay: retryDay, toggleDark: toggleDark,
    showUploadPage: showUploadPage, deleteUserModule: deleteUserModule,
    saveUserModule: saveUserModule, deleteModule: deleteModule,
    touchStart: touchStart, touchMove: touchMove, touchEnd: touchEnd,
    copySample: copySample, handleMultipleFiles: handleMultipleFiles,
    autoSaveModules: autoSaveModules
  };
})();

document.addEventListener('DOMContentLoaded', APP.init);
