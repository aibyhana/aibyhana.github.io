---
title: Majority Element
date: 2026-12-16
topic: Code puzzles/neetcode-250
status: seed
---

# My Solution
```python
from collections import Counter 

class Solution:
    def majorityElement(self, nums: List[int]) -> int:
        dic = Counter(nums)
        return max(dic, key=dic.get)
```

# AI 

### Step-by-Step Trace
Suppose `nums = [10, 2, 2, 10, 2]`:

1. `dic` becomes `{10: 2, 2: 3}`.
2. `max()` looks at the keys `10` and `2`, and runs `dic.get(key)` on each to get their scores:
   * Key `10` $\rightarrow$ `dic.get(10)` returns **`2`**
   * Key `2` $\rightarrow$ `dic.get(2)` returns **`3`**
3. `max()` compares the scores (`2` vs `3`), sees `3` is bigger, and **returns the winning key (`2`)**—not the score!


### Complexity
* **Time:** **$O(n)$** — `Counter(nums)` takes $O(n)$ to count everything, and `max()` scans the unique keys in at most $O(n)$ without doing any sorting.
* **Space:** **$O(n)$** — to store the counts in `dic`.
