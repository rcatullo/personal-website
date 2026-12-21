export type Project = {
  title: string;
  detail: string;
  link?: string;
};

export type ProjectSection = {
  heading: string;
  projects: Project[];
};

export function getProjectSections(): ProjectSection[] {
  return [
    {
      heading: 'Computer Science',
      projects: [
        {
          title:
            'MatSeparate: Evaluating Hierarchical Patch Classifiers for Scene-Level Material Segmentation',
          detail:
            'with Diego Bustamante and Anna Fisher Lopez, CS 231N, Stanford University, 2026. Hierarchical material recognition with patch classifiers, compared against vision transformers.',
        },
        {
          title: 'CS 224N Final Project',
          detail:
            'CS 224N, Stanford University, 2026. Parameter-efficient fine-tuning of language models.',
        },
        {
          title:
            'TReK: Talazoparib Resistance Knowledge Graph with Integrated Question-Answering',
          detail:
            'with Anshika Agarwal, CS 224V, Stanford University, 2025. Citation-linked biomedical knowledge graph built from 178 PubMed abstracts, with a multi-hop question-answering agent evaluated against retrieval-augmented generation.',
        },
        {
          title: 'Fused Conv2D–Maxpool Kernel',
          detail:
            'Stanford University, September 2025. AWS Trainium2 NKI kernel achieving up to a 100x speedup at 92.6% MFU.',
        },
        {
          title:
            'Sim2Real: Improving Autonomous Driving Performance by Learning from World Models with Privileged Information',
          detail:
            'with Jack Liu, Mac Ya, and Sunny Yu, CS 224R, Stanford University, Spring 2025. Student–teacher distillation from a simulation-trained expert for autonomous driving world models.',
        },
        {
          title: 'Algebraic Geometry Codes',
          detail:
            'with Kevin Rizk, CS 250, Stanford University, 2025. Expository overview following Stichtenoth: algebraic geometry codes generalizing Reed–Solomon codes and beating the Gilbert–Varshamov bound.',
          link: 'https://obnh745pyfptrm8z.public.blob.vercel-storage.com/papers/CS250_Project-eZuEJUz7TRvZfL0CTah1gdBK3VAeB4.pdf',
        },
        {
          title: 'PSPACE-hardness of Two-Player Games',
          detail:
            'with Tanvi Deshpande, CS 254, Stanford University, 2024.',
          link: 'https://obnh745pyfptrm8z.public.blob.vercel-storage.com/papers/PSPACE-hardness%20of%20Two-Player%20Games.pdf',
        },
      ],
    },
    {
      heading: 'Mathematics',
      projects: [
        {
          title: 'Frobenius Splitting of the Moduli Stack of G-Bundles',
          detail:
            'Honors thesis advised by Xinwen Zhu, Stanford University, 2025. The moduli stack of principal G-bundles inherits a Frobenius splitting from the Ran Grassmannian, proved in special cases.',
        },
        {
          title: "Riemann's Existence Theorem and Admissible Covers",
          detail:
            'advised by Mohan Swaminathan, Stanford Undergraduate Research Institute in Mathematics, 2024. Branched covers of curves and Belyi maps.',
          link: 'https://obnh745pyfptrm8z.public.blob.vercel-storage.com/papers/SURIM_2024.pdf',
        },
        {
          title: 'Algebraic Spaces and Stacks',
          detail:
            'tutorial notes on moduli spaces, algebraic spaces, and stacks, Oxford, April 2024.',
        },
        {
          title: 'Supersingular Diagonal Curves and their Genera',
          detail:
            'with Aaryan Sukhadia and Miguel Machado, mentored by Benjamin Church and Spencer Dembner, Stanford Undergraduate Research Institute in Mathematics, 2023. Classification of supersingular diagonal curves via the Stickelberger criterion.',
          link: 'https://obnh745pyfptrm8z.public.blob.vercel-storage.com/papers/SURIM_2023.pdf',
        },
      ],
    },
    {
      heading: 'Talks and Editorial',
      projects: [
        {
          title: 'Moduli Spaces',
          detail:
            'talk, Stanford Undergraduate Research Institute in Mathematics, 2024.',
        },
        {
          title: 'Cardinality',
          detail:
            'Content Editor, Stanford undergraduate mathematics journal, Issue 0, Winter 2025.',
        },
      ],
    },
  ];
}
