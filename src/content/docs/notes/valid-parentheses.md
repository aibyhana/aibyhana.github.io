---
title: Valid Parentheses
date: 2026-12-20
topic: Code puzzles/neetcode-250
status: settled
---

First stack problem after a while, let's go!
```python
class Solution:
    def isValid(self, s: str) -> bool:
    
        dic = {"{":"}", "(":")", "[":"]"}
        st = []
        for ch in s:   
            if ch in dic:
                st.append(ch)
            else:
                if len(st) != 0:
                    top = st.pop()
                    if ch != dic[top]:
                        return False
                else: 
                    return False

        if len(st) == 0:
            return True
        else: 
            return False
```
