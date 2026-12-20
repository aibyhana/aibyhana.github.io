---
title: Longest Common Prefix
date: 2026-12-15
topic: Code puzzles/neetcode-250
status: settled
---

# Problem 
You are given an array of strings `strs`. Return the longest common prefix of all the strings.

If there is no longest common prefix, return an empty string `""`.

### Examples

**Example 1:**
```text
Input: strs = ["bat","bag","bank","band"]
Output: "ba"
```

**Example 2:**
```text
Input: strs = ["dance","dag","danger","damage"]
Output: "da"
```

**Example 3:**
```text
Input: strs = ["neet","feet"]
Output: ""
```

### Constraints
- `1 <= strs.length <= 200`
- `0 <= strs[i].length <= 200`
- `strs[i]` is made up of lowercase English letters if it is non-empty.
# Thoughts

This problem was really hard for me to solve as I am relearning my foundations. I had to get a whiteboard and solve it by hand, but the idea behind it is actually really simple. 

The idea is that you stack words on top of each (think of it as a grid)  for example: 


| Word | i=0 | i=1 | i=2 | i=3 |
| --- | :---: | :---: | :---: | :---: |
| strs[0] | F | l | o | w |
| strs[1] | F | l | a | g |
| strs[2] | F | l | y | _ |
: Stacking the words in a grid to compare them column by column.

and you traverse down the columns through the first for loop ==for i, letter in enumerate(strs[0))== and keep track of the rows through the second for loop ==for word in strs==. 

The reason why you loop over the first word only is because the common prefix cannot be bigger than the first word. 

# My Solution

```python
class Solution:
    def longestCommonPrefix(self, strs: List[str]) -> str:
        prefix = "" 

        for i, letter in enumerate(strs[0]): 
            for word in strs: 
                if i == len(word) or word[i] != letter:
                    return prefix
            prefix += letter 
        return prefix 

```

All of my solutions are handwritten (sometimes on a whiteboard), however this time, because I struggled to intuitively understand it, I made a visualizer out of my algorithm using AI. I will figure out a way to include it in my blog notes.
