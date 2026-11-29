(() => {
  'use strict';

  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches || false;

  // 阅读进度条
  const bar = document.getElementById('reading-progress-bar');
  if (bar) {
    const update = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      bar.style.width = (max > 0 ? Math.min(1, window.scrollY / max) * 100 : 0) + '%';
    };
    window.addEventListener('scroll', update, {passive: true});
    window.addEventListener('resize', update);
    update();
  }

  // 章节进入视口时淡入
  const reveals = [...document.querySelectorAll('.reveal')];
  if (reveals.length) {
    if (!reduced && 'IntersectionObserver' in window) {
      document.body.classList.add('reveal-ready');
      const observer = new IntersectionObserver(entries => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      }, {rootMargin: '0px 0px -8% 0px'});
      reveals.forEach(item => observer.observe(item));
    } else {
      reveals.forEach(item => item.classList.add('is-visible'));
    }
  }

  // 小实验 01：指令 → 动作
  const demoTasks = {
    cup: {
      caption: '任务：把杯子放到托盘上',
      path: 'M288 204 C 330 168 386 176 424 232 L 424 190 C 456 176 496 192 512 246',
      visible: ['obj-cup'],
      steps: ['锁定杯子与托盘位置', '绕开桌面上的其他物体', '闭合夹爪并抬升', '移到托盘上方，放下']
    },
    bottle: {
      caption: '任务：绕开障碍，拿到瓶子',
      path: 'M288 204 C 316 128 392 96 456 120 C 500 138 508 186 502 232 L 502 196',
      visible: ['obj-bottle', 'obj-obstacle'],
      steps: ['识别瓶子和障碍物', '抬高末端越过障碍', '对准瓶身抓取', '退出障碍区并保持稳定']
    },
    cloth: {
      caption: '任务：把毛巾叠好',
      path: 'M288 204 C 340 236 386 252 430 246 C 470 240 470 262 430 268 C 392 274 396 288 434 286',
      visible: ['obj-cloth'],
      steps: ['找到毛巾可抓取的角', '捏住一角抬升', '沿中线折叠', '压平并松开夹爪']
    }
  };

  const taskButtons = [...document.querySelectorAll('.task-buttons button')];
  const objects = [...document.querySelectorAll('.obj')];
  const stepItems = [...document.querySelectorAll('#demo-steps li')];
  const demoPath = document.getElementById('demo-path');
  const demoDot = document.getElementById('demo-dot');
  const demoCaption = document.getElementById('demo-caption');
  let demoFrame = 0;

  const placeDot = ratio => {
    if (!demoPath || !demoDot) return;
    const point = demoPath.getPointAtLength(demoPath.getTotalLength() * ratio);
    demoDot.setAttribute('cx', point.x);
    demoDot.setAttribute('cy', point.y);
  };

  const runDemo = name => {
    const task = demoTasks[name];
    if (!task || !demoPath || !demoDot) return;
    cancelAnimationFrame(demoFrame);
    taskButtons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.task === name)));
    objects.forEach(object => {
      const visible = task.visible.includes(object.id);
      object.classList.toggle('is-hidden', !visible);
      object.classList.toggle('is-target', visible);
    });
    demoPath.setAttribute('d', task.path);
    if (demoCaption) demoCaption.textContent = task.caption;
    stepItems.forEach((item, index) => {
      item.textContent = task.steps[index];
      item.classList.remove('is-active');
    });
    if (reduced) {
      placeDot(0.6);
      return;
    }
    const start = performance.now();
    const duration = 2200;
    const tick = now => {
      const progress = Math.min(1, (now - start) / duration);
      placeDot(progress);
      const active = Math.min(3, Math.floor(progress * 4));
      stepItems.forEach((item, index) => item.classList.toggle('is-active', index === active));
      if (progress < 1) demoFrame = requestAnimationFrame(tick);
      else stepItems.forEach(item => item.classList.remove('is-active'));
    };
    demoFrame = requestAnimationFrame(tick);
  };

  if (taskButtons.length && demoPath) {
    taskButtons.forEach(button => button.addEventListener('click', () => runDemo(button.dataset.task)));
    runDemo('cup');
  }

  // 小实验 02：动作分块
  const track = document.getElementById('chunk-track');
  if (track) {
    const cells = Array.from({length: 32}, () => {
      const cell = document.createElement('i');
      track.append(cell);
      return cell;
    });
    const input = document.getElementById('chunk-range');
    const value = document.getElementById('chunk-value');
    const count = document.getElementById('chunk-count');
    const hint = document.getElementById('chunk-hint');
    const note = document.getElementById('chunk-note');
    const smoothMeter = document.getElementById('smooth-meter');
    const reactMeter = document.getElementById('react-meter');
    const smoothValue = document.getElementById('smooth-value');
    const reactValue = document.getElementById('react-value');

    const applyChunk = () => {
      const size = Math.max(1, Math.min(16, Number(input?.value) || 8));
      cells.forEach((cell, index) => {
        const group = Math.floor(index / size);
        cell.classList.add('on');
        cell.classList.toggle('start', index % size === 0);
        cell.classList.toggle('alt', group % 2 === 1);
      });
      const smooth = Math.round(30 + ((size - 1) / 15) * 65);
      const react = Math.round(95 - ((size - 1) / 15) * 60);
      if (value) value.textContent = String(size);
      if (hint) hint.textContent = size + ' 步';
      if (count) count.textContent = '共 ' + Math.ceil(32 / size) + ' 次推理';
      if (smoothMeter) smoothMeter.style.width = smooth + '%';
      if (reactMeter) reactMeter.style.width = react + '%';
      if (smoothValue) smoothValue.textContent = smooth + '%';
      if (reactValue) reactValue.textContent = react + '%';
      if (note) {
        if (size <= 2) note.textContent = '每一步都重新推理：灵活、反应快，但动作容易抖动，误差会累积。';
        else if (size <= 6) note.textContent = '小块动作：兼顾反应与稳定，适合需要频繁纠正的任务。';
        else if (size <= 11) note.textContent = '中等块长：兼顾动作连贯性与反应速度。';
        else note.textContent = '大块动作：一次生成更多步，动作更连贯；遇到突发变化时反应更慢，需要重规划。';
      }
    };

    input?.addEventListener('input', applyChunk);
    applyChunk();
  }

  // 小实验 03：评测小测
  const quizList = document.getElementById('quiz-list');
  if (quizList) {
    const questions = [
      {
        question: '同一个模型，换了一张桌布后成功率从 90% 降到 40%，最可能说明什么？',
        options: ['机器人硬件坏了', '模型对背景变化泛化不足', '相机像素太低'],
        answer: 1,
        why: '在任务和机器人不变的情况下，只改变背景就导致成功率骤降，通常说明模型过度依赖训练时的视觉特征，泛化不足。'
      },
      {
        question: '一段演示视频里连续 10 次都成功，能说明什么？',
        options: ['已经可以直接商用', '只证明这 10 次在特定条件下成功', '模型已经不需要评测'],
        answer: 1,
        why: '演示通常经过挑选，次数和场景都有限。它能说明系统在这组条件下可行，但不能替代覆盖不同场景、连续运行的评测。'
      },
      {
        question: '为什么失败样例很重要？',
        options: ['方便剪成短视频', '能帮助定位感知、决策或执行的薄弱环节', '可以忽略，只看成功案例就够了'],
        answer: 1,
        why: '失败样例直接暴露系统的薄弱环节：是没看见、看错了，还是动作执行不稳定。它是改进模型与测试集的重要线索。'
      }
    ];
    const scoreText = document.getElementById('quiz-score');
    let score = 0;

    const renderQuiz = () => {
      quizList.textContent = '';
      score = 0;
      if (scoreText) scoreText.textContent = '已答对 0 / 3';
      questions.forEach(item => {
        const li = document.createElement('li');
        li.className = 'quiz-item';
        const title = document.createElement('h3');
        title.textContent = item.question;
        const options = document.createElement('div');
        options.className = 'quiz-options';
        const why = document.createElement('p');
        why.className = 'quiz-why';
        why.textContent = item.why;
        item.options.forEach((label, index) => {
          const button = document.createElement('button');
          button.type = 'button';
          button.className = 'quiz-option';
          button.textContent = label;
          button.addEventListener('click', () => {
            if (options.dataset.answered) return;
            options.dataset.answered = 'true';
            [...options.children].forEach((option, optionIndex) => {
              option.disabled = true;
              if (optionIndex === item.answer) option.classList.add('is-correct');
              else if (optionIndex === index) option.classList.add('is-wrong');
            });
            if (index === item.answer) {
              score += 1;
              if (scoreText) scoreText.textContent = '已答对 ' + score + ' / 3';
            }
            why.classList.add('is-visible');
          });
          options.append(button);
        });
        li.append(title, options, why);
        quizList.append(li);
      });
    };

    document.getElementById('quiz-reset')?.addEventListener('click', renderQuiz);
    renderQuiz();
  }
})();
