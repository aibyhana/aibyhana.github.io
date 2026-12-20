---
title: Remove Element
date: 2026-12-16
topic: Code puzzles/neetcode-250
status: settled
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

# The lambda function

==lambda num: num == '_'==  is just a short way of writing a  one-line function without giving it a name. It is identical to writing:


```python
def check_underscore(num):
    return num == '_'
```

For any item in the list, this function simply asks: "Is this item '_'?" and returns either True or False.

Since .sort() sorts in ascending order (smallest to largest), 0 (False) comes before 1 (True). That means everything that is not _ gets moved to the front, and every _ gets pushed to the back.
