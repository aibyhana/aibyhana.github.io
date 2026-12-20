---
title: Concatenation of Array
date: 2026-12-12
topic: Code puzzles/neetcode-250
status: settled
---

## The problem

You get an integer array `nums` of length $n$. Build a new array `ans` of length $2n$ that holds `nums` twice, back to back. So `ans[i]` and `ans[i + n]` both equal `nums[i]` for every $0 \le i < n$.

| Input | Output |
| --- | --- |
| `[1,4,1,2]` | `[1,4,1,2,1,4,1,2]` |
| `[22,21,20,1]` | `[22,21,20,1,22,21,20,1]` |
: The two examples.

## My solution

Loop over `nums` twice and append each value to `ans`.

```python solution.py
from typing import List


class Solution:
    def getConcatenation(self, nums: List[int]) -> List[int]:
        ans = []
        for _ in range(2):
            for num in nums:
                ans.append(num)
        return ans
```


## Complexity

Time is $O(n)$, since each element gets appended twice. Space is $O(n)$ for the output array.

::: details A shorter way
Python can repeat a list directly.

```python
class Solution:
    def getConcatenation(self, nums: List[int]) -> List[int]:
        return nums * 2
```

`nums + nums` works too.
:::
