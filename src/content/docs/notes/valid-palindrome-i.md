---
title: Valid Palindrome I
date: 2026-12-19
topic: Code puzzles/neetcode-250
status: seed
---

```python
class Solution:
    def isPalindrome(self, s: str) -> bool:
        kept = ""
        for ch in s.lower():
            if ch.isalnum():
                kept += ch

        l, r = 0, len(kept) - 1
        result = True

        while l < r:
            if kept[l] != kept[r]:
                result = False
                break
            l += 1
            r -= 1
        return result
                            
```

# Optimal solution 

```python
class Solution:
    def isPalindrome(self, s: str) -> bool:
        kept = "".join(ch for ch in s.lower() if ch.isalnum())
        return kept == kept[::-1]                
            ```
