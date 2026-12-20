---
title: Valid Anagram
date: 2026-12-12
topic: Code puzzles/neetcode-250
status: settled
---

## The problem

Given two strings `s` and `t`, return `true` if they are anagrams of each other. Otherwise, return `false`. Two strings are anagrams when they hold the same characters, each the same number of times, in any order. Both strings contain only lowercase English letters.

| `s` | `t` | Output |
| --- | --- | --- |
| `"racecar"` | `"carrace"` | `true` |
| `"jar"` | `"jam"` | `false` |
| `"x"` | `"x"` | `true` |
: The three examples.

## My solution

Strings of different lengths can't be anagrams, so check that first. Then count how often each letter appears in `s`, using a dict. Go through `t` and take one off the count for each of its letters. If `t` has a letter that `s` doesn't, return `False` right away. At the end, every count should be back at zero. A count that isn't zero means one string had more of that letter.

```python solution.py
class Solution:
    def isAnagram(self, s: str, t: str) -> bool:
        if len(s) != len(t):
            return False

        letters = dict()

        for char in s:
            if char not in letters:
                letters[char] = 1
            else:
                letters[char] += 1

        for char in t:
            if char not in letters:
                return False
            else:
                letters[char] -= 1

        for count in letters.values():
            if count != 0:
                return False

        return True
```

> [!TIP] Why a dict and not a set
> In [[Contains Duplicate]] a set was enough, because the only question was whether a value had been seen. Here the number of times matters too. `"aab"` and `"abb"` have the same letters and the same length, but different counts. A set would call them anagrams.

## Complexity

Time is $O(n)$, where $n$ is the length of `s`. Each string is read once, and the last loop visits at most 26 keys. Space is $O(1)$, since the dict never holds more than 26 keys, one per lowercase letter.

::: details A shorter way
`Counter` from `collections` does the counting for you. Two counters are equal when they hold the same letters with the same counts.

```python
from collections import Counter


class Solution:
    def isAnagram(self, s: str, t: str) -> bool:
        return Counter(s) == Counter(t)
```

Sorting both strings works too: `sorted(s) == sorted(t)`. It is slower, $O(n \log n)$, because of the sort.
:::
