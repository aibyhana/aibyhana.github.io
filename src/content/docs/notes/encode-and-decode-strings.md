---
title: Encode and Decode Strings
date: 2026-12-22
topic: Code puzzles/neetcode-250
status: settled
---

```python 
class Solution:

    def encode(self, strs: List[str]) -> str:
        result = ""
        for s in strs: 
            result += str(len(s)) + "#" + s 
        return result
    # encoding ["Hello", "World"]
    # results in "5#Hello5#World"
    
    def decode(self, s: str) -> List[str]:
        result, i = [], 0 
        while i < len(s):
            j = i 
            while s[j] != "#":
                j += 1
            length = int(s[i: j]) # finding 5# we are extracting 5
            #slice the word itself
            start = j + 1 # index of H
            end = start + length # index of H + 5 
            result.append(s[start:end])
            i = end #jump to next word
        return result
```
