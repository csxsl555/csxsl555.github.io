---
title: Python 并发编程
date: 2026-07-15 12:00:00
tags: [Python, 并发, 多线程, 多进程, AsyncIO]
categories: Python
---

## 多线程

适合 IO 密集型任务（花费更多时间在等待）。

核心思想：当一个线程在等待 IO 时，释放 GIL（全局解释器锁），其他线程可以继续执行，从而提高程序的整体效率。但对于 CPU 密集型任务效果不太理想。

<!-- more -->

使用 `concurrent.futures.ThreadPoolExecutor` 模块的 `ThreadPoolExecutor` 可以方便地实现多线程，为我们处理了所有的线程管理。

在文件顶部 `from concurrent.futures import ThreadPoolExecutor, as_completed`。

例如：

```python
import time
from concurrent.futures import ThreadPoolExecutor, as_completed

def do_work(task_id: int, duration: float = 0.1) -> str:
    """模拟一个耗时的任务"""
    import time
    time.sleep(duration)
    return f"Task {task_id} completed in {duration} seconds"

def run_threading(tasks: list, max_workers: int = 5) -> list[str]:
    """使用多线程执行任务"""
    results : list[str] = []
    with ThreadPoolExecutor(max_workers=max_workers) as executor:
        # 提交任务
        future_to_task = [executor.submit(do_work, task_id, 0.1) for task_id in range(tasks)]
        
        # 获取结果
        for future in as_completed(future_to_task):
            result = future.result()
            results.append(result)
    
    return results
```

## 多进程

会创建独立的 Python 进程，每个进程有自己独立的内存空间和 Python 解释器。可以实现真正的并行运行。

适合 CPU 密集型任务（花费更多时间在计算）。

与多线程相比会消耗更多内存并产生更多的系统开销。

使用 ProcessPoolExecutor。

例如：

```python
import time
from concurrent.futures import ProcessPoolExecutor, as_completed

def do_cpu_work(task_id: int, iterations: int = 1000000) -> str:
    """模拟一个耗时的 CPU 密集型任务"""
    result = 0
    for i in range(iterations):
        result += i
    return f"CPU Task {task_id} completed with result {result}"

def run_multiprocessing(tasks: int = 5, max_workers: int = 5) -> list[str]:
    """使用多进程执行任务"""
    results : list[str] = []

    with ProcessPoolExecutor(max_workers=max_workers) as executor:
        # 提交任务
        future_to_task = [executor.submit(do_cpu_work, task_id, 1000000) for task_id in range(tasks)]
        
        # 获取结果
        for future in as_completed(future_to_task):
            result = future.result()
            results.append(result)

    return results
```

## AsyncIO

适合 IO 密集型任务。不适合 CPU 密集型任务。

不使用线程，而是利用带有事件循环的单线程来管理多个协程。

适合网络爬虫、异步请求等场景。

```python
import asyncio
import time

async def do_async_work(task_id: int, duration: float = 0.1) -> str:
    """模拟一个耗时的异步任务"""
    await asyncio.sleep(duration)
    return f"Async Task {task_id} completed in {duration} seconds"

async def run_asyncio(tasks: int = 5) -> list[str]:
    """使用 AsyncIO 执行任务"""
    tasks_list = [do_async_work(task_id, 0.1) for task_id in range(tasks)]
    
    # 并发执行所有任务
    results = await asyncio.gather(*tasks_list)
    
    return list(results)
```

## 参考

<https://www.bilibili.com/video/BV1116ABSES1>