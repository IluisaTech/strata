import { Image } from '@iluisa/strata/kit';

export default function ADiagramInBothThemes() {
  return (
    <div className="page-content-read">
      <Image
        src="media/pipeline.svg"
        darkSrc="media/pipeline-dark.svg"
        alt="A push starts a build and test run; a passing run publishes."
        width={640}
        height={200}
        tone="diagram"
        caption="What happens after a push."
      />
    </div>
  );
}
