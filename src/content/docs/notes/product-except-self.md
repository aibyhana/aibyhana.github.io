---
title: Product Except Self
date: 2026-12-20
topic: Code puzzles/neetcode-250
status: settled
---

# My Solution (that failed from being too slow) 

```python
import math

class Solution:
    def productExceptSelf(self, nums: List[int]) -> List[int]:

        i = 0 
        results = []
        while i < len(nums):
            right = nums[i+1:]
            left = nums[:i]
            r = math.prod(right)
            l = math.prod(left)
            results.append(l * r)
            i += 1

        return results
```

It failed because it is O(n^2) oops.
