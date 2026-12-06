---
date: 2026-12-02
title: 'My LFX Mentorship Journey with Kyverno'
tags:
  - Community
  - LFX Mentorship
excerpt: How I started contributing to Kyverno, got selected for LFX Mentorship 2026 Term 3, and added user namespace support to Kyverno's Pod Security policies.
draft: false
authors:
  - name: Suhani
coverImage: assets/thumbnail.png
---

## Introduction

From September to November 2026, I had the opportunity to be an LFX mentee with Kyverno, working on adding Kubernetes user namespace support to its Pod Security policies. In this post, I want to share how I got started with open source, how I became part of the mentorship, what I worked on, and what I learned along the way.

My journey actually started in May 2026, when I was in the final year of my BCA.

I wanted to start contributing to open source, but I didn't want to pick a project randomly. I had a few things in mind. I wanted to work on a project that solved real-world problems, was used at scale, and gave me an opportunity to develop practical DevOps skills. Most importantly, I wanted to be part of a community where people were welcoming and willing to help each other.

When I came across Kyverno, it felt like it checked all these boxes. Looking back, choosing Kyverno was one of the best decisions I made.

## How I started contributing to Kyverno

To be honest, I was a bit confused in the beginning. Kyverno is a policy engine for Kubernetes, which means it checks resources against a set of rules before the cluster accepts them. I didn't really know where to start.

So I began with the docs. While reading them, I noticed small issues on the website, like the [light mode colors](https://github.com/kyverno/website/pull/2007), broken footer links and blog thumbnails, and started fixing them. That's how my first contributions happened.

As I kept reading and fixing, I slowly understood the policies, then Kyverno's architecture, and then the product as a whole. Once I felt more confident, I moved to the main Kyverno repo and started fixing bugs in the Helm charts, the CLI and generate rules.

During this time, I also picked up a small habit that helped me a lot. Every day, I posted a short update on the Kyverno Slack about what I had worked on. It kept me motivated, and even small progress felt exciting when I shared it.

Along with Slack, I started attending the community meetings regularly. I think it's one of the best ways to connect with maintainers. You can talk to them directly, discuss issues, share new approaches and hear about upcoming features. The Kyverno maintainers were always kind and patient with my questions, which made me feel welcome.

## Growing as a contributor

A few weeks into all this, I applied for LFX Term 2, but it didn't work out that time. I was a bit disheartened and even started exploring other communities like Headlamp.

Right then, I got a message from [Shuting Zhao](https://github.com/realshuting), one of the Kyverno maintainers. She had noticed my contributions and the pull request (PR) reviews I had been doing, encouraged me to keep going, and suggested I apply for the reviewer role once I knew Kyverno better. I've always felt that reviewing is a contribution too, because reviewing others' work helps you understand the project and how other people approach the same problems.

That message came at just the right time and gave me the motivation I needed. It reminded me that I had joined Kyverno to learn, not just to get into LFX.

So I kept going: contributing, working on the policies, attending the meetings and helping with Kyverno's release, which showed me how the project gets shipped to users. Over those months, I understood the project much better.

Around this time, something I never saw coming happened. Jim Bugwadia, Kyverno's Co-founder, nominated me to speak at KubeCon + CloudNativeCon North America 2026. I would join the maintainers to lead the [Kyverno ContribFest](https://events.linuxfoundation.org/kubecon-cloudnativecon-north-america/program/schedule/?search=building+the+future+of+unified+policy-as-code+with+kyverno), and also give a [lightning talk](https://events.linuxfoundation.org/kubecon-cloudnativecon-north-america/program/schedule/?search=kyverno%3A+the+supercharged+future+of+cloud+native+policy+as+code) of my own.

Honestly, I had to read that message twice. The Co-founder of Kyverno himself was asking me to represent his project on one of the biggest stages in cloud native. It was just unbelievable! Only a few months earlier, I was fixing small website issues, and now this. I was so happy and proud, and I couldn't stop smiling for days.

We rushed through everything: the passport, the travel plans and a scholarship application. Everything was falling into place, and I even received the Dan Kohn Scholarship of $2,000. But just when it all seemed set, my US visa didn't come through, and I couldn't go. It stung for a while, but I believe everything happens for a reason. Being nominated was a win in itself, and it only made me more determined to keep going.

## Getting selected for LFX Mentorship

For Term 3, I applied to the project [_Update Pod Security Standards for User Namespaces_](https://github.com/cncf/mentoring/issues/1982).

Along with a resume and cover letter, the application asked for a short video, 2 to 5 minutes long, explaining the problem and a proposed solution. Since I had already spent a few months in the codebase, I felt well prepared. In my video, I explained how I would approach the project.

And I got selected!

I was over the moon! Somewhere deep down, I had a feeling it might work out, but seeing "Congratulations" in that email was a real pinch me moment. All those months of contributing had finally paid off, and it made me even more excited to do good work.

![My LFX Mentorship acceptance email](assets/lfx-selection.png)

## About my project

Kubernetes has a feature called **user namespaces** (`hostUsers: false`). I like to think of it as a hotel room key: inside your room you're in charge, so you're "root", but that key can't open any other room in the building. In the same way, root inside the container isn't root on the actual machine.

Because of this, starting with Pod Security Standards v1.35, Kubernetes relaxes a few checks for these Pods: `runAsNonRoot` and `runAsUser` in the Restricted profile, and `procMount` in the Baseline profile only (Restricted still enforces it). Kyverno hadn't caught up yet, so it was still blocking Pods that Kubernetes allows. My task was to fix that.

Before changing anything, I compared every Kubernetes Pod Security check with Kyverno's policies, and found that over time they had drifted away from what Kubernetes actually does. In the kyverno/policies repo, only 5 of the 19 checks fully matched, so along with user namespace support, I also fixed this drift.

Ammar's advice that "understanding is more important" shaped how I worked. Before writing code, I would work out my own solution and approach and present it to my mentors in our weekly meeting. By the next meeting, I tried to have it done and be one step ahead. This made everything much easier.

With my mentors' guidance, I:

- added user namespace support everywhere Kyverno checks Pod Security, including a new optional Helm setting, `podSecurityUserNamespaces` (chart 3.9.2 / Kyverno v1.19.2) ([#17693](https://github.com/kyverno/kyverno/pull/17693), [#17913](https://github.com/kyverno/kyverno/pull/17913), [Pod Security Admission fork #6](https://github.com/kyverno/pod-security-admission/pull/6), [policies#1569](https://github.com/kyverno/policies/pull/1569))
- wrote the docs and an [official Kyverno blog post](https://main.kyverno.io/blog/2026/10/27/user-namespaces-pod-security/) about the feature

I finished the core project by the midterm, so I picked up a few extra things too:

- **Version pinning** ([#18268](https://github.com/kyverno/kyverno/pull/18268)): Kyverno's Pod Security policies can now match a specific Kubernetes version (v1.25 to v1.37).
- **Fixing the root cause** ([#18235](https://github.com/kyverno/kyverno/pull/18235)): the policies had drifted because there was no automatic way to track Pod Security changes in new Kubernetes releases. So I built a bot that opens an issue whenever a new Kubernetes version changes Pod Security, to keep this from happening again.
- **New policies** for tools like Argo CD, Istio, Linkerd and KubeVirt.

By the end of the mentorship, I had 16 merged PRs across four Kyverno repos.

## My mentorship experience

The main challenges were:

1. **Finding what had changed:** comparing every Kubernetes check with Kyverno's policies took a lot of careful reading.
2. **Different Kubernetes versions:** each version applies the rules a little differently, so the policies had to follow the version a user chooses.
3. **Stopping the drift for good:** fixing it once wasn't enough, so I had to think about how to catch future changes automatically.

Over these three months, I learned how Pod Security works in Kubernetes, how Kyverno's policies are written and tested, and how the Kyverno runtime works internally. Writing new policies also taught me how projects like Argo CD, Istio, Linkerd and KubeVirt work.

My mentors, [Ammar Yasser](https://www.linkedin.com/in/ammar-yasser-0470401aa/) and [Raunak Madan](https://www.linkedin.com/in/madan-raunak/), guided me through weekly meetings where we planned next steps, discussed approaches and worked through places where I was stuck.

I'm really grateful to Ammar and Raunak, and to the Kyverno maintainers for reviewing my work.

## Tips for future applicants

1. **Start small.** Begin with the docs or small PRs to learn how the project and its reviews work.
2. **Show up regularly.** Daily updates and community meetings keep you consistent and help maintainers get to know you.
3. **Review others' PRs.** It's a contribution too, and it helps you understand the project.
4. **Focus on learning, not just LFX.** Your contributions get better, and so does your application.

## What's next

I successfully completed the LFX Mentorship in November 2026.

When I started, I honestly used to think that tech was not for me.

Today, after this mentorship, I've worked on Kubernetes security policies, read through Kubernetes source code and built features for Kyverno users. It still feels a little surprising to say this, but I now believe that I can do this too.

With my mentors' encouragement, I've also applied for the Kyverno reviewer role, and I'll keep contributing.

If you're thinking about contributing to open source or applying for LFX, just start, even with something small. Keep showing up and keep learning. It really does add up.

If you'd like to connect, you can find me on [GitHub](https://github.com/Suhani95) and [LinkedIn](https://www.linkedin.com/in/suhani95).

## Resources

- [Kyverno](https://kyverno.io) · [Kyverno docs](https://kyverno.io/docs/)
- [My Kyverno blog post: user namespace support in Pod Security policies](https://main.kyverno.io/blog/2026/10/27/user-namespaces-pod-security/)
- [My LFX project proposal](https://github.com/cncf/mentoring/issues/1982)
- [Project issue: kyverno/kyverno#15979](https://github.com/kyverno/kyverno/issues/15979)
- [Kubernetes user namespaces](https://kubernetes.io/docs/concepts/workloads/pods/user-namespaces/)
