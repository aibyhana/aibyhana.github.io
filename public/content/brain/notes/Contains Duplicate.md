---
date: 2026-12-12
tags: [neetcode-250]
status: settled
---

# Contains Duplicate

## The problem

Given an integer array `nums`, return `true` if any value appears more than once. Otherwise, return `false`.

| Input | Output |
| --- | --- |
| `[1, 2, 3, 3]` | `true` |
| `[1, 2, 3, 4]` | `false` |
: The two examples.

## My solution

Go through `nums` and keep a set of the values seen so far. If a value is already in the set, it's a duplicate, so return `True` right away. If the loop finishes, every value was unique.

```python solution.py
from typing import List


class Solution:
    def hasDuplicate(self, nums: List[int]) -> bool:
        unique = set()

        for num in nums:
            if num in unique:
                return True
            else:
                unique.add(num)

        return False
```

> [!TIP] Why a set
> Checking `num in unique` takes $O(1)$ on average with a set. With a list, each check scans every item, so the whole loop becomes $O(n^2)$.

## Complexity

Time is $O(n)$, since each element is checked and added once. Space is $O(n)$ for the set in the worst case, when there are no duplicates.


This always builds the full set. The loop above can stop at the first duplicate.
:::
