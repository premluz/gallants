---
id: DOC-007
type: reference
status: accepted
owner: architect
date: 2026-12-05
summary: The knightly vocabulary: each product term, its meaning, and the plain name used in code and schemas.
tags: [area/product, area/design]
related: [SPEC-001, SPEC-013]
---

# Glossary: the knightly convention

The owner asked that Gallants be thought of as knights and that the product follow that
convention. Interface text and documents use the Term. Code, schemas, events and APIs use
the plain Code name, so identifiers stay obvious to any engineer or agent. Acceptance of
this vocabulary is Q-006.

## Things

| Term | Meaning | Code name |
|---|---|---|
| The Order | The whole Gallants network | `order` |
| Gallant | A member who helps | `member`, `persona` |
| Visor down / visor up | Acting under a pseudonym / under one's real name | `persona.kind = masked / named` |
| Coat of arms | A profile: name or alias, skills, area, availability | `profile` |
| Craft | A skill from the shared skill list | `skill` |
| Circle | Any group of Gallants | `circle` |
| Chapter | A Circle for a place: the local group | `circle.kind = chapter` |
| Fellowship | A Circle for a craft or cause: a tribe | `circle.kind = fellowship` |
| Report | A raw submission that someone needs help | `report` |
| Call for Aid (Call) | A qualified, actionable request for help | `call` |
| Summons | A Marshal's request to a specific Gallant to answer a Call | `summons` |
| Deed | A completed act of help, recorded | `deed` |
| The Chronicle | The news wall | `post`, `feed` |
| Quest | A project that Gallants can join | `quest` |
| Muster | A gathering with a time and place: an event | `muster` |
| Accolade | Vouching that turns a Squire into a Gallant | `vouch` |
| Keep | A server node that stores and relays for one or more Circles | `keep`, `node` |
| Charter | A Circle's signed founding record and rules | `circle.charter` |

## Roles

| Term | Meaning | Code name |
|---|---|---|
| Visitor | Someone without an account | `visitor` |
| Squire | A registered member not yet vouched for | `squire` |
| Gallant | A vouched member | `gallant` |
| Herald | May publish Circle news to the Chronicle | `herald` |
| Warden | Qualifies Reports and handles flags | `warden` |
| Marshal | Dispatcher: matches Gallants to Calls and sends Summons | `marshal` |
| Steward | Administers a Circle | `steward` |
| Seneschal | Administers a Keep and Order-wide settings | `seneschal` |

## Tone

The convention is a light frame, not a costume. Use the terms as names. Do not write
archaic prose, and never use the theme in text about a person in need: a Call describes a
neighbor who needs a hand, in plain and respectful words.
