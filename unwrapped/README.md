# Finn Unwrapped

Finn Unwrapped is a private, mobile-first interactive year-in-review. The 2026 edition is *Small Human, Big World*. The [project hub](https://chatgpt.com/space/page_c9248be7c2e88191aba06ebe44057f92) and its three child Pages are the living specifications.

```text
unwrapped/
├── shared/
│   ├── pipeline/
│   │   ├── huckleberry/
│   │   ├── photos/
│   │   └── travel/
│   └── scenes/
└── editions/2026/
    ├── config.yaml
    ├── stats_inventory.yaml
    ├── data/
    │   ├── originals/
    │   └── travel/
    ├── assets/curated/
    ├── storyboard/
    ├── theme/
    └── reel/
```

Keep source selection and statistical definitions in the edition. Shared pipeline code should accept edition configuration so future editions can use different sources. Store verified outputs in the edition's ignored `data/` directory and curated media in its ignored `assets/` directory. Keep credentials in local secret storage. Keep the entire project outside the existing Docker build context until private delivery is designed.

The tracked inventory defines the approved metrics. Its verification policy requires source evidence, coverage, and an applicable denominator before a result can appear in the reel. Missing and unverified metrics stay unavailable. The December snapshot in the research Page is preliminary. Refresh the 2026 edition in January after the December 31 cutoff.
