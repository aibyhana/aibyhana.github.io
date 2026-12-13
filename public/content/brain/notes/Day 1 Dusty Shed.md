---
title: "Day 1: Dusty Shed"
date: 2026-12-13
tags: [Advent of Code]
status: settled
---

I have decided to opt for a [coding challenge](https://adventofcode.com/2026/) this year, after my coding skills got rusty from using so much AI coding agents for programming. So far, it's been extremely enjoyable. Here is my solution for day 1!
# The Challenge: Part 1

"So, you know how we've been having such bad weather?" The Elf's hat is almost blown off her head as she leads you further into the outskirts of the North Pole complex. "The planes haven't been able to fly for a while, which means we're getting quite low on supplies. If we don't get new parts soon, we won't have time to make all the presents for Christmas!"

She leads you around a corner and toward a building you've never been inside. "Of course, we haven't always used planes." You almost trip over a long piece of metal as she slowly pushes open a rusty door on the side of the building. It takes your vision a few moments to adjust to the darkness; at first, all you can make out is dust and cobwebs.

"That brings us to our backup plan." You finally manage to resolve the large machine in the middle of the room: it's a giant Christmas train! Elves are hurriedly cleaning, organizing, loading, and otherwise preparing the train for immediate departure.

The Elf carefully leads you through the chaos. "There's an old rail network that reaches enough of the important facilities near here to get us what we need, if you're quick." Clearly, the Elves have already decided that you will be going on this mission.

To save Christmas, the Elves need you to return with the supplies they need by December 12th.

Collect stars by solving puzzles. Two puzzles will be made available on each day; the second puzzle is unlocked when you complete the first. Each puzzle grants one star. Good luck!

There are only six more types of things that the Elves need to find and load on the train before it can depart. All of the crates, tanks, boxes, and bins are labeled with the ID number of the type of thing they contain; the Elves have even found a list of each container's ID number (your puzzle input) for you to reference.

Unfortunately, although there was clearly a careful inventory management system at work here once, those records seem to have been lost, and so nobody remembers what each ID actually means.

You approach a group of Elves searching for the contraptions, gizmos, and apparatuses. They have had no luck searching through the hundreds of crates, but one of the Elves seems to recall that they used to have a lot of apparatuses and gizmos and contraptions.

Maybe there's a faster way to find what they're looking for: identify the three most common IDs in the list. For example:

57
57
55
57
76
78
57
45
43
78
43
76
43
78
57
45
57
76
43
43
76
In this list, the three most common IDs are 76, 57, and 43. Surely, these are the IDs for the gizmos, contraptions, and apparatuses! (Multiplying these IDs together gives 186276.)

Analyze [your list of IDs](https://adventofcode.com/2026/day/1/input). What do you get if you multiply together the three IDs which appear most often?

# My solution

My puzzle answer was the correct answer: 687028804.

```python solution.py
from collections import Counter
import math

with open("input.txt", "r") as file: 
    ids = [int(line.strip()) for line in file if line.strip()]

counts = Counter(ids) 
ordered_ids = [] 

for id_num, count in counts.most_common(): 
    ordered_ids.append(id_num)

top_3 = ordered_ids[:3] 
result = math.prod(top_3)
print(result) 
```

## Short Explanation


```python
from collections import Counter 
import math

# opening input.txt in read mode 
with open("input.txt", "r") as file:
    # removing spaces and typing each number as int for each line
    # if line.strip() so it skips empty lines 
    ids = [int(line.strip()) for line in file if line.strip()]

# counts how many each unique id appear in ids and their occurrences for example {244:2, 553:6, 32:1} 
counts = Counter(ids) 

ordered_ids = [] 

# what counts.most_common() gives you: [(553, 6), (244, 2), (32, 1)] 
for id_num, count in counts.most_common(): 
    # we just want the id_num 
    ordered_ids.append(id_num)

# just grabbing the first 3 results
top_3 = ordered_ids[:3]
result = math.prod(top_3) 
print(result) 
```

# Part 2

That worked perfectly! The Elves quickly locate all the contraptions, apparatuses, and gizmos they need.

While they're loaded onto the train, you go to help the Elves looking for the remaining three types of things they need: thingamabobs, thingamajigs, and screws. One of the Elves vaguely recalls her grandfather complaining about how he had to walk all the way across the shed every time he needed a thingamajig, thingamabob, or a screw, since there were always so few containers of each.

This time, you'll need to identify the three least common IDs in the list. In the example list above, the three least common IDs are 45, 78, and 55; these multiply together to produce 193050.

Analyze your list of IDs again. What do you get if you multiply together the three IDs which appear least often?

# My Solution


My puzzle answer was the correct one: 312967830.

```python solution.py
import math
from collections import Counter

# opening the file 
with open("input.txt", "r") as file:
    ids = [int(line.strip()) for line in file if line.strip()]

counts = Counter(ids)  # e.g. {533: 2, 242: 10, 101: 4}
ordered_ids = []

for id_num, count in counts.most_common():
    # we just want the ids ordered from most common to least common
    ordered_ids.append(id_num)

# grabs the last 3 items (the 3 least common IDs)
bottom_3 = ordered_ids[-3:]

result = math.prod(bottom_3)
print(result)  
```
