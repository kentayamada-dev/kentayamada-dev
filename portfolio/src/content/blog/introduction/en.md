---
title: "About me, a software engineer who has worked in Canada and Japan"
description: "An introduction to Kenta Yamada, a software engineer: my years in Toronto, the AI service I'm building in Tokyo, my VS Code extensions, and what this blog is about."
date: 2026-12-24
---

Hi, I'm Kenta Yamada, a software engineer in Tokyo.

This is my first post, so I'll walk through what I've studied and built so far. At the end, I also share what I plan to write about here.

## Learning in Toronto

In the fall of the year I finished high school, I moved to Toronto. I first went to a language school at the University of Toronto. Then I studied computer science at the same university.

I chose the university because its computer science program has a reputation as the best in Canada. I also liked that it covers everything from basic theory to AI and system development.

After graduating, I joined a local company.

## Building an app for real estate appraisers

There, I spent about three years on the frontend of an app that real estate appraisers use at work. I used React, Next.js, and TypeScript to add new features and redesign existing screens.

The feature I remember best is a Kanban board that shows the progress of every job. Back then, the app spread the details of each job over many screens. That made it hard to see the whole picture.

Before designing any screens, I went through the workflow with the people involved. I pictured the moments when they would use the board and decided what mattered most. From there, I handled the design, the code, and the tests. The finished board showed the state of every job at a glance, and our clients spoke highly of it.

This project taught me that understanding people's work matters even more than writing the code.

Users aren't the only people I need to understand. We often started on a feature before we had settled its requirements. Small misunderstandings could then turn into major rework. So I asked about the purpose of each feature and when people would use it. I also went over the requirements and the API with designers, backend engineers, and testers. That kept major rework down as we moved forward.

I also worked on speed, because a slow app is hard to use. One screen showed a huge list of properties, and it had become slow to load and scroll. I tested several options and chose virtual scrolling, which draws only the visible rows. The app skips the rows outside the screen, so more data adds almost no extra drawing. The screen rendered faster and used less memory.

When I redesigned screens, I made them easier to read and easier to change later. I managed the parts of the UI in Storybook so that other screens could reuse them.

## Building an AI service in Tokyo

Today, I'm in Tokyo, building a data analysis service that uses AI. People without special training can ask questions about their company's data in plain language. The AI then takes care of the rest, from crunching the numbers to making charts and reports. As in my last job, the users are people in the field and not data experts.

My main job is the frontend, such as the dashboards. I also handle the design, the infrastructure, the data connections, and the release to production. Before I start building, I check that an idea can work. When a decision isn't mine to make, I bring the options along with the one I'd recommend.

The way I build has changed a lot too. I put AI to full use at every stage, from sorting out requirements to writing code and testing. I spend my days building an AI service together with AI.

Giving AI more information doesn't always help. The answers get better when I pass along only what it needs. I shared this view when I had a chance to speak at an in-house AI training event. I also write team rules and AI instructions so that everyone gets the same quality with AI.

Some of my teammates work overseas. When Japanese doesn't get the point across, I interpret in English to keep things moving. My years in Toronto help me in moments like these.

## Building outside work

I keep building things outside work. Most of the time, I want to make my own development easier. If something slows me down, there's always someone else with the same problem. That's how I came to publish two VS Code extensions on the [Visual Studio Marketplace](https://marketplace.visualstudio.com/publishers/kentayamada).

One turns a project into text for AI. When I published it in 2024, everyone was copying code and pasting it into chat. It saved me from pasting files one by one, and that was a big help. AI can now read a project on its own, so the extension has outlived its purpose.

The other adds your own commands to the status bar. From there, you can run the commands you use most. You can also change their text and colors.

As of December 2026, the two extensions have more than 1,200 installs in total.

## What I will write about

Building things like these means keeping up with new technology. Frontend tools change fast, so I follow them through articles and videos. When something interests me, I try it out, because I understand it better that way. I also enjoy thinking about what it could bring to my work.

This blog is where I'll keep notes from those experiments. I'll write about what went well, where I got stuck, and how I fixed it. I hope it helps anyone with the same problem.

Thanks for reading.

I designed an api in tokyo. I also built a kanban board with Next.js.
