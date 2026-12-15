---
date: 2026-12-16
tags: [Code puzzles/neetcode-250]
status: seed
---

# My Solution

```python
class Solution:
    def removeElement(self, nums: List[int], val: int) -> int:
        k=0 

        for i, num in enumerate(nums):
            if num == val: 
                nums[i] = "_"
                continue
            
            k += 1
        
        nums.sort(key=lambda num: num == '_')
        return k
```
