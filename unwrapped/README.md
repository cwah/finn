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

Keep source selection and statistical definitions in the edition. Shared pipeline code should accept edition configuration so future editions can use different sources. Store verified outputs in the edition's ignored `data/` directory and curated media in its ignored `assets/` directory. Keep credentials in local secret storage. The Finnbook test includes only player code, theme files and sample data in the Docker build context. The build uses `deploy/bundle-review.py` to inline these assets in one document outside the public directory. PocketBase checks the exact `users` username `catherine` for every request. The test link is `/?review=2026`. Keep private snapshots, photos and audio out of the image.

The tracked inventory defines the approved metrics. Its verification policy requires source evidence, coverage, and an applicable denominator before a result can appear in the reel. Missing and unverified metrics stay unavailable. The December snapshot in the research Page is preliminary. Refresh the 2026 edition in January after the December 31 cutoff.

See [private content deployment](../deploy/UNWRAPPED.md) for the approved snapshot, optional media, and rollback procedure.
